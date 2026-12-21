# SkillsCapital demo site

Click-through demo of the SkillsCapital web app, generated from the design canvas.
The first screen (`index.html`) picks a journey: Prospect, Client, Client not signed in, or Partner
(with partner type and location).

In any screen, the small **Demo** button (bottom right) has *Change journey* and *Restart journey*.
Pressing **Esc** twice also returns to the journey picker.

## Updating

Don't edit the screens here by hand. They are exported from the design canvas:

```
python3 tools/export.py <canvas project folder> .
```

`tools/src` holds the small renderer (`dc-lite.js`), the demo controls and the journey picker.
All data shown is sample data.
