fn main() {
    // The UI is embedded at compile time, so rebuild when any web file changes.
    println!("cargo:rerun-if-changed=web");
    tauri_build::build()
}
