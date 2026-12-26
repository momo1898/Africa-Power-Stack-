# Power Stack City

An open-world browser game about the Africa Power Stack, set in stylised districts of Kinshasa, Lagos, Nairobi and Yaoundé. You walk and drive, take on 24 missions (six per city, one for each level of the stack) and win by raising collective wellbeing.

Open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is no build step.

| File | What it holds |
| --- | --- |
| `js/data.js` | Cities, missions, dialogue, facts with sources, and the weights that link levels to daily life. Edit or translate here. |
| `js/world.js` | Ground, buildings, landmarks, lamps, sky and water |
| `js/actors.js` | People, vehicles and traffic |
| `js/audio.js` | Radio grooves, engine and signals, all generated in the browser |
| `js/game.js` | Simulation, missions, driving, camera and screens |
| `js/three.min.js` | three.js r149 (MIT, see `three.LICENSE.txt`) |

Scores and weights are design choices, not measurements. Mission characters and events are invented; each "In the real world" note links to its source. No living politician is named.
