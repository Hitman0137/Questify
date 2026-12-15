# Questify Asset Prep Tools

Deterministic pixel-art asset preparation pipeline for Questify.

## Setup (PowerShell)

If `Pillow` and `numpy` are not installed in your Python environment, create an isolated venv outside the repo:

```powershell
python -m venv $env:TEMP\assetprep-venv
& $env:TEMP\assetprep-venv\Scripts\Activate.ps1
pip install -r tools\asset-prep\requirements.txt
```

## Run for a World

```powershell
python tools\asset-prep\build_assets.py --world w1
```

To regenerate only `_prep/preview.html`, `_prep/stacked_preview.png`, and `_prep/gif/scene_move.gif` without touching final PNGs or sidecar JSONs:

```powershell
python tools\asset-prep\build_assets.py --world w1 --preview-only
```

To rebuild the ground tile/band, shifted `bg_w1_far.png` (`--shift 56`), manifest, and previews without touching character sheets:

```powershell
python tools\asset-prep\build_assets.py --world w1 --ground-only --shift 56
```

This reads `client/public/assets/_reference/<world>/`, writes intermediate inspection sheets and `preview.html` to `client/public/assets/_prep/`, and outputs final sprite sheets, backgrounds, UI/FX assets, palettes, and manifest JSON files under `client/public/assets/`.
