# Power Stack City

An open-world browser game about the Africa Power Stack, set in the real downtowns of four cities at true scale: Gombe (Kinshasa), Lagos Island (Lagos), the city centre (Nairobi) and Centre ville (Yaoundé). Each playable area is 1.7 km by 1.56 km. You walk and drive, take on 24 missions (six per city, one for each level of the stack) and win by raising collective wellbeing.

Open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is no build step.

| File | What it holds |
| --- | --- |
| `js/data.js` | Cities, missions, dialogue, facts with sources, and the weights that link levels to daily life. Edit or translate here. |
| `data/*.json` | The four maps: streets, buildings, water, parks, trees and terrain |
| `js/citymap.js` | Reads a map; street routing, collisions, ground height |
| `js/materials.js` | Surfaces: ground, building fronts, foliage, water and sky |
| `js/world.js` | Builds the 3D city from a map: buildings, landmarks, lamps, bridges, trees |
| `js/render.js` | Contact shadows, glow and colour grading (computers only) |
| `js/actors.js` | People, vehicles and traffic |
| `js/audio.js` | Radio grooves, engine and signals, all generated in the browser |
| `js/game.js` | Simulation, missions, driving, camera and screens |
| `js/three.min.js` | three.js r149 (MIT, see `three.LICENSE.txt`) |

Scores and weights are design choices, not measurements. Mission characters and events are invented; each "In the real world" note links to its source. No living politician is named.

## Map data

Streets, building outlines, water, parks and mapped trees are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), with extra building outlines from Google Open Buildings and Microsoft, through [Overture Maps](https://overturemaps.org) release 2026-12-16.0. Terrain comes from the open Terrain Tiles data set. The files in `data/` are a derived database under the ODbL.

What is estimated: most building heights (mapped for 184 of 2,857 buildings in Kinshasa, 1,084 of 4,822 in Lagos, 247 of 2,282 in Nairobi and 18 of 2,693 in Yaoundé), all building fronts and shop signs, most lamps, stalls and street trees, and the detail on landmarks. Mission places without a real counterpart sit on ordinary unnamed buildings.

To rebuild the maps: `python3 tools/fetch_overture.py`, then `python3 tools/build_maps.py <download folder> data`.
