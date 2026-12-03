# Orion Community Setups

Publish a new Orion Launcher setup **without touching any code** simply by adding a new subfolder here on GitHub (`Add file -> Upload files` inside `setups/<your-setup-slug>/`).

## Folder Structure

```text
setups/
  your-setup-name/
    anything.orion        # Required: exported .orion backup archive
    home.jpg              # Optional: home screen screenshot (jpg/png/webp)
    drawer.jpg            # Optional: app drawer screenshot (jpg/png/webp)
    post.md               # Optional: custom title, creator handle, tags & notes
```

### What Gets Extracted Automatically
- Your **Grid Dimensions**, **Icon Shape**, **Scale**, **Depth Clock**, **Drawer Edge Dock Tabs**, **Blur Effect**, **Accent Hex**, and **Icon Pack Package** are read directly from `backup.json` inside the `.orion` file.
- If no screenshot is uploaded, the embedded wallpaper inside `.orion` is extracted automatically.
- Personal app lists (`appPreferencesList`) and weather locations are stripped automatically during build and **never exposed publicly**.

### Optional `post.md` Template

```markdown
---
title: Midnight Minimal
author: yourhandle
tags: [Minimal, Monochrome, Scribe]
iconPackName: Delta Icons
description: Clean monochrome 4x5 layout with glow Scribe gestures enabled.
---
```
