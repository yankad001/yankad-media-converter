YANKAD MEDIA CONVERTER
=======================

FILES
- index.html
- style.css
- script.js

HOW TO RUN IN TREBEDIT (ANDROID)
1. Open TrebEdit and create a new project/folder named YANKAD MEDIA CONVERTER.
2. Create three files with the exact names above.
3. Paste each file's matching code into it and save.
4. Open index.html using TrebEdit Preview or your browser.
5. Keep an internet connection for the first load: FFmpeg WebAssembly is loaded from public CDNs.

HOW IT CONVERTS
The browser downloads FFmpeg WebAssembly and converts the selected local video to MP3 in the browser. The video is not uploaded to a conversion server. MP3 quality choices are 128, 192, and 320 kbps.

IMPORTANT LIMITATIONS
- This is a browser-based implementation; it is not a native Android converter.
- First load needs internet and downloads the conversion engine (several MB).
- Older/low-memory phones may fail on long or high-resolution videos. The page limits input size to 250 MB, but smaller files are recommended on phones.
- A browser must support WebAssembly and the selected input's codecs. MKV/AVI support can vary.
- The video must contain an audio stream.
- A static host must serve the files over HTTPS for best compatibility.
- The page uses external CDN resources, so it is not fully offline.
- Use only videos you own or have permission to process.

FREE HOSTING
You can publish the three files on GitHub Pages:
1. Create/sign in to GitHub and make a public repository (for example, yankad-media-converter).
2. Upload index.html, style.css, and script.js to the repository's root.
3. Open repository Settings > Pages.
4. Under Build and deployment, choose Deploy from a branch, select main and /(root), then Save.
5. Wait for the Pages URL to appear in Settings > Pages. Open that exact URL on your phone.

If TrebEdit Preview blocks module imports, use the hosted HTTPS URL after publishing. Do not rename the files unless you also update the references in index.html.
