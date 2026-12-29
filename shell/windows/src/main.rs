// A thin window around the web game, so every player always runs the same version.
#![windows_subsystem = "windows"]
fn main() {
    tauri::Builder::default().run(tauri::generate_context!()).expect("could not open the game window");
}
