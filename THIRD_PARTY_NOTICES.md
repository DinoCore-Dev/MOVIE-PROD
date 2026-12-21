# Third-party notices

## FFmpeg static Windows binary

The Windows installer bundles the FFmpeg executable supplied by `ffmpeg-static` (package version 5.3.x; upstream binary release tag `b6.1.1`). The package declares **GPL-3.0-or-later**. A copy of the GPL version 3 license is included as `LICENSE-FFMPEG-GPL-3.0.txt` and is installed with the application.

- Package source and build/download scripts: <https://github.com/eugeneware/ffmpeg-static/tree/v5.3.0>
- Upstream FFmpeg source: <https://ffmpeg.org/download.html>
- FFmpeg license overview: <https://ffmpeg.org/legal.html>

The application invokes FFmpeg as a separate local process; it does not upload media. Anyone redistributing the installer must preserve the applicable notices and comply with the GPL, including making the corresponding FFmpeg source/build materials available as required. Review the exact included binary's configuration and licensing before public/commercial redistribution.

Other application dependencies retain their respective licenses; see each package's `LICENSE` file in `node_modules`.
