//! Embed the app icon into the Windows .exe (Explorer/taskbar icon).
//! macOS gets its icon from the .app bundle (CI copies assets/icon.icns
//! into Contents/Resources and sets CFBundleIconFile); the runtime
//! window icon is set in main.rs from assets/icon.png on all platforms.
fn main() {
    #[cfg(windows)]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("../../assets/icon.ico");
        if let Err(e) = res.compile() {
            println!("cargo:warning=icon embed failed: {e}");
        }
    }
    println!("cargo:rerun-if-changed=../../assets/icon.ico");
}
