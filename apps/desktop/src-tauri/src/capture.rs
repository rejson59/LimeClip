//! Screen capture via GDI `BitBlt`.
//!
//! No injection, no hooks: we only read the composited desktop surface the
//! same way any screenshot tool does. Output is a top-down BGRA buffer that
//! `encode` turns into YUV420 and H.264.

use crate::settings::{CAPTURE_MAX_HEIGHT, CAPTURE_MAX_WIDTH};

/// A captured frame, top-down BGRA (alpha is always 255 after `BitBlt`).
#[derive(Debug, Clone)]
pub struct Frame {
    pub width: usize,
    pub height: usize,
    pub bgra: Vec<u8>,
}

impl Frame {
    /// Allocates an empty frame buffer for `width x height` (BGRA).
    pub fn new(width: usize, height: usize) -> Self {
        Self {
            width,
            height,
            bgra: vec![0u8; width * height * 4],
        }
    }

    /// Resizes in place when the dimensions changed, keeping the allocation.
    fn resize(&mut self, width: usize, height: usize) {
        let needed = width * height * 4;
        if self.width != width || self.height != height {
            self.width = width;
            self.height = height;
            self.bgra.clear();
            self.bgra.resize(needed, 0);
        } else if self.bgra.len() != needed {
            self.bgra.resize(needed, 0);
        }
    }
}

#[derive(Debug, thiserror::Error)]
pub enum CaptureError {
    #[error("no display available")]
    NoDisplay,
    #[error("capture region is empty")]
    EmptyRegion,
    #[error("gdi call failed: {0}")]
    Gdi(String),
    #[error("capture is only implemented on Windows")]
    Unsupported,
}

/// Physical rectangle of the region being captured (virtual-screen coordinates).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Region {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Computes the capture region for the focused window's monitor, falling back
/// to the primary monitor. Coordinates are physical pixels because the process
/// is per-monitor DPI aware.
pub fn focused_monitor_region() -> Region {
    imp::focused_monitor_region()
}

/// Scales `(width, height)` down to fit the capture cap while keeping it even
/// (H.264 4:2:0 needs even dimensions).
pub fn fit_to_cap(width: u32, height: u32) -> (u32, u32) {
    let w = width.max(2);
    let h = height.max(2);
    let scale = (CAPTURE_MAX_WIDTH as f64 / w as f64)
        .min(CAPTURE_MAX_HEIGHT as f64 / h as f64)
        .min(1.0);
    let scaled_w = ((w as f64 * scale).round() as u32).max(2);
    let scaled_h = ((h as f64 * scale).round() as u32).max(2);
    (scaled_w & !1, scaled_h & !1)
}

/// A reusable GDI surface for one region.
pub struct Capturer {
    region: Region,
    width: usize,
    height: usize,
    imp: imp::Surface,
}

impl Capturer {
    /// Creates a capturer for `region`, capped to the maximum capture size.
    pub fn new(region: Region) -> Result<Self, CaptureError> {
        if region.width <= 0 || region.height <= 0 {
            return Err(CaptureError::EmptyRegion);
        }
        let (width, height) = fit_to_cap(region.width as u32, region.height as u32);
        let imp = imp::Surface::new(width, height)?;
        Ok(Self {
            region,
            width: width as usize,
            height: height as usize,
            imp,
        })
    }

    pub fn region(&self) -> Region {
        self.region
    }

    pub fn width(&self) -> usize {
        self.width
    }

    pub fn height(&self) -> usize {
        self.height
    }

    /// Grabs the next frame into a freshly allocated buffer.
    pub fn grab(&mut self) -> Result<Frame, CaptureError> {
        let mut frame = Frame::new(self.width, self.height);
        self.grab_into(&mut frame)?;
        Ok(frame)
    }

    /// Grabs the next frame into an existing buffer.
    ///
    /// Reusing one `Frame` keeps the capture loop allocation-free: a 1080p
    /// BGRA frame is ~8 MB and allocating it 30 times a second would waste
    /// more time in the allocator than in `BitBlt`.
    pub fn grab_into(&mut self, frame: &mut Frame) -> Result<(), CaptureError> {
        self.imp.blit(self.region)?;
        let src = self.imp.buffer();
        frame.resize(self.width, self.height);
        frame.bgra.copy_from_slice(src);
        Ok(())
    }
}

/// Parses the capture source id into a region. `"primary"` / `"0"` mean the
/// primary monitor; anything else is treated as a monitor index and resolved
/// lazily by the platform layer.
pub fn region_for_source_id(id: &str) -> Region {
    imp::region_for_source_id(id)
}

#[cfg(windows)]
mod imp {
    use super::{CaptureError, Region};
    use std::ffi::c_void;
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, GetMonitorInfoW,
        MonitorFromWindow, ReleaseDC, SelectObject, StretchBlt, SetStretchBltMode, BITMAPINFO,
        BI_RGB, DIB_RGB_COLORS, HALFTONE, HBITMAP, HDC, HGDIOBJ, HMONITOR, MONITORINFO,
        MONITOR_DEFAULTTONEAREST, SRCCOPY,
    };
    use windows_sys::Win32::UI::HiDpi::{
        SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN,
    };

    /// Makes the process per-monitor DPI aware once, so `BitBlt` reads real
    /// physical pixels instead of a DWM-scaled copy.
    pub fn ensure_dpi_aware() {
        use std::sync::Once;
        static ONCE: Once = Once::new();
        ONCE.call_once(|| unsafe {
            // A failure means awareness was already set (e.g. by the manifest).
            let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        });
    }

    fn primary_region() -> Region {
        unsafe {
            Region {
                x: 0,
                y: 0,
                width: GetSystemMetrics(SM_CXSCREEN),
                height: GetSystemMetrics(SM_CYSCREEN),
            }
        }
    }

    fn region_of_monitor(monitor: HMONITOR) -> Option<Region> {
        if monitor.is_null() {
            return None;
        }
        unsafe {
            let mut info = MONITORINFO {
                cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if GetMonitorInfoW(monitor, &mut info) == 0 {
                return None;
            }
            let rect = info.rcMonitor;
            Some(Region {
                x: rect.left,
                y: rect.top,
                width: rect.right - rect.left,
                height: rect.bottom - rect.top,
            })
        }
    }

    pub fn focused_monitor_region() -> Region {
        ensure_dpi_aware();
        unsafe {
            let hwnd = GetForegroundWindow();
            if !hwnd.is_null() {
                let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
                if let Some(region) = region_of_monitor(monitor) {
                    if region.width > 0 && region.height > 0 {
                        return region;
                    }
                }
            }
        }
        primary_region()
    }

    pub fn region_for_source_id(id: &str) -> Region {
        ensure_dpi_aware();
        let trimmed = id.trim();
        if trimmed.is_empty() || trimmed == "primary" || trimmed == "0" {
            return focused_monitor_region();
        }
        // Monitor indices other than the primary are resolved through the
        // foreground window's monitor on this build (single-monitor parity).
        primary_region()
    }

    /// Owns a memory DC + top-down DIB section the size of the capture target.
    pub struct Surface {
        screen_dc: HDC,
        mem_dc: HDC,
        bitmap: HBITMAP,
        previous: HGDIOBJ,
        bits: *mut u8,
        width: usize,
        height: usize,
    }

    // The raw pointers are only touched from the thread that owns the surface.
    unsafe impl Send for Surface {}

    impl Surface {
        pub fn new(width: u32, height: u32) -> Result<Self, CaptureError> {
            ensure_dpi_aware();
            unsafe {
                let screen_dc = GetDC(std::ptr::null_mut());
                if screen_dc.is_null() {
                    return Err(CaptureError::NoDisplay);
                }
                let mem_dc = CreateCompatibleDC(screen_dc);
                if mem_dc.is_null() {
                    ReleaseDC(std::ptr::null_mut(), screen_dc);
                    return Err(CaptureError::Gdi("CreateCompatibleDC".into()));
                }

                let mut info: BITMAPINFO = std::mem::zeroed();
                info.bmiHeader.biSize = std::mem::size_of_val(&info.bmiHeader) as u32;
                info.bmiHeader.biWidth = width as i32;
                // Negative height => top-down DIB, matching BGRA row order.
                info.bmiHeader.biHeight = -(height as i32);
                info.bmiHeader.biPlanes = 1;
                info.bmiHeader.biBitCount = 32;
                info.bmiHeader.biCompression = BI_RGB;

                let mut bits: *mut c_void = std::ptr::null_mut();
                let bitmap = CreateDIBSection(
                    screen_dc,
                    &info,
                    DIB_RGB_COLORS,
                    &mut bits,
                    std::ptr::null_mut(),
                    0,
                );
                if bitmap.is_null() || bits.is_null() {
                    DeleteDC(mem_dc);
                    ReleaseDC(std::ptr::null_mut(), screen_dc);
                    return Err(CaptureError::Gdi("CreateDIBSection".into()));
                }

                let previous = SelectObject(mem_dc, bitmap as HGDIOBJ);
                SetStretchBltMode(mem_dc, HALFTONE);

                Ok(Self {
                    screen_dc,
                    mem_dc,
                    bitmap,
                    previous,
                    bits: bits as *mut u8,
                    width: width as usize,
                    height: height as usize,
                })
            }
        }

        pub fn buffer(&self) -> &[u8] {
            unsafe { std::slice::from_raw_parts(self.bits, self.width * self.height * 4) }
        }

        /// Copies the desktop region into the DIB, scaling when the region is
        /// larger than the capture target.
        pub fn blit(&mut self, region: Region) -> Result<(), CaptureError> {
            unsafe {
                let result = if region.width as usize == self.width && region.height as usize == self.height
                {
                    BitBlt(
                        self.mem_dc,
                        0,
                        0,
                        self.width as i32,
                        self.height as i32,
                        self.screen_dc,
                        region.x,
                        region.y,
                        SRCCOPY,
                    )
                } else {
                    StretchBlt(
                        self.mem_dc,
                        0,
                        0,
                        self.width as i32,
                        self.height as i32,
                        self.screen_dc,
                        region.x,
                        region.y,
                        region.width,
                        region.height,
                        SRCCOPY,
                    )
                };
                if result == 0 {
                    return Err(CaptureError::Gdi("BitBlt".into()));
                }
            }
            Ok(())
        }
    }

    impl Drop for Surface {
        fn drop(&mut self) {
            unsafe {
                if !self.previous.is_null() {
                    SelectObject(self.mem_dc, self.previous);
                }
                if !self.bitmap.is_null() {
                    DeleteObject(self.bitmap as HGDIOBJ);
                }
                if !self.mem_dc.is_null() {
                    DeleteDC(self.mem_dc);
                }
                if !self.screen_dc.is_null() {
                    ReleaseDC(std::ptr::null_mut(), self.screen_dc);
                }
            }
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use super::{CaptureError, Region};

    pub fn ensure_dpi_aware() {}

    pub fn focused_monitor_region() -> Region {
        Region {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
        }
    }

    pub fn region_for_source_id(_id: &str) -> Region {
        focused_monitor_region()
    }

    pub struct Surface;

    impl Surface {
        pub fn new(_width: u32, _height: u32) -> Result<Self, CaptureError> {
            Err(CaptureError::Unsupported)
        }

        pub fn buffer(&self) -> &[u8] {
            &[]
        }

        pub fn blit(&mut self, _region: Region) -> Result<(), CaptureError> {
            Err(CaptureError::Unsupported)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fit_to_cap_scales_4k_down_to_1080p() {
        assert_eq!(fit_to_cap(3840, 2160), (1920, 1080));
    }

    #[test]
    fn fit_to_cap_keeps_small_regions_and_even_dimensions() {
        assert_eq!(fit_to_cap(1280, 720), (1280, 720));
        assert_eq!(fit_to_cap(1365, 768), (1364, 768));
        assert_eq!(fit_to_cap(2560, 1080), (1920, 810));
    }

    #[test]
    fn fit_to_cap_never_returns_zero() {
        let (w, h) = fit_to_cap(1, 1);
        assert!(w >= 2 && h >= 2);
        assert_eq!(w % 2, 0);
        assert_eq!(h % 2, 0);
    }
}
