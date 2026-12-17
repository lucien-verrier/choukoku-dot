# Local projects and bitmap capture
Choose a folder in a compatible Chromium browser (localhost/HTTPS). Projects are top-level JSON files; select again after reload. Save writes the selected file, Save current as creates a new file, Rename changes metadata. No silent autosave. Export remains available. Do not edit the same file concurrently in another tab.

Bitmap capture accepts browser-decodable images, rectangular crops and optional empty-column segmentation. Assign one Unicode character per region. Existing mappings require confirmation and one undo restores the batch. Optional outline masks are stored in v1 JSON; older editors will not preserve all layered editing operations. PSD export to PNG first. Outline preview uses white foreground and black outline.

Undo shortcut now listens in capture phase and the drawing canvas takes focus on pointer down; text fields retain native undo. Browser verification pending.
