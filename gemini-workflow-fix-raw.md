```yaml
name: render

on:
  workflow_dispatch:

jobs:
  render:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Install system dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core

      - name: Install npm dependencies
        run: npm install

      - name: Install chrome-headless-shell and export CHROME_PATH
        run: |
          npx -y @puppeteer/browsers install chrome-headless-shell@stable --path "$HOME/.cache/puppeteer"
          CHROME_PATH="$(find "$HOME/.cache/puppeteer" -type f -name 'chrome-headless-shell' -executable | head -n 1)"
          echo "CHROME_PATH=$CHROME_PATH" >> "$GITHUB_ENV"

      - name: Render frames
        run: TOTAL=25.36 node render.mjs

      - name: Encode videos with ffmpeg
        run: |
          ffmpeg -y \
            -framerate 30 -i frames/f%04d.png \
            -i voice/voice.wav \
            -i music.wav \
            -filter_complex "[1:a][2:a]amix=inputs=2:weights=1 0.7:normalize=0[aout]" \
            -map 0:v -map "[aout]" \
            -c:v libx264 -preset medium -pix_fmt yuv420p \
            -c:a aac -b:a 160k \
            -shortest \
            out-raw.mp4

          ffmpeg -y \
            -framerate 30 -i frames/f%04d.png \
            -i voice/voice.wav \
            -i music.wav \
            -filter_complex "[0:v]ass=captions.ass[vout];[1:a][2:a]amix=inputs=2:weights=1 0.7:normalize=0[aout]" \
            -map "[vout]" -map "[aout]" \
            -c:v libx264 -preset medium -pix_fmt yuv420p \
            -c:a aac -b:a 160k \
            -shortest \
            out.mp4

      - name: Upload rendered videos
        uses: actions/upload-artifact@v4
        with:
          name: rendered-videos
          path: |
            out.mp4
            out-raw.mp4
```