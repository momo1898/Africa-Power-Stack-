# Power Stack City

An open-world browser game about the Africa Power Stack, set in the real downtowns of four cities at true scale: Gombe (Kinshasa), Lagos Island (Lagos), the city centre (Nairobi) and Centre ville (Yaoundé). Each playable area is 1.7 km by 1.56 km. You walk and drive, take on 24 missions (six per city, one for each level of the stack) and win by raising collective wellbeing.

Open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is no build step.

| File | What it holds |
| --- | --- |
| `js/data.js` | Cities, missions, dialogue, facts with sources, and the weights that link levels to daily life. Edit or translate here. |
| `data/*.json` | The four maps: streets, buildings, water, parks, trees and terrain |
| `data/people/` | Character meshes, skeletons, skin and cloth textures |
| `js/citymap.js` | Reads a map; street routing, collisions, ground height |
| `js/materials.js` | Surfaces: ground, building fronts, foliage, water and sky, plus wetness, puddles and headlights |
| `js/glow.js` | Emissive maps: rooms behind windows, shop interiors, neon and light-box signs, LED screens |
| `js/weather.js` | Clouds, mist, rain, storms, dust, wind and lightning, and the planar mirror for puddles and water |
| `js/detail.js` | Procedural street and facade parts that load around the player: window bars, sills, shutters, shopfronts, kerbs, drains, stalls, grass |
| `js/people.js`, `js/motion.js` | Rigged characters, fabric materials, walking and sitting poses, cloth simulation |
| `js/vehicles.js` | Vehicle bodies, glass, cabins, wheels, drivers and painted sides |
| `js/world.js` | Builds the 3D city from a map: buildings, landmarks, lamps, bridges, trees |
| `js/render.js` | Volumetric fog, contact shadows, glow and colour grading (computers only) |
| `js/actors.js` | Crowd behaviour, parked cars and traffic |
| `js/audio.js` | Radio grooves, engine and signals, all generated in the browser |
| `js/game.js` | Simulation, missions, driving, camera and screens |
| `js/three.min.js` | three.js r149 (MIT, see `three.LICENSE.txt`) |

Scores and weights are design choices, not measurements. Mission characters and events are invented; each "In the real world" note links to its source. No living politician is named.

## Weather and graphics

The weather changes by itself, with a mix that suits each city. Press R, or use the Pause menu, to pick clear, cloudy, mist, rain, storm or dust. The Pause menu also has a graphics setting. Automatic starts high and steps down on a slow device. Phones skip the puddle mirrors, the volumetric fog and the glow.

## Characters

Bodies, skeletons and base garments come from [MakeHuman](http://www.makehumancommunity.org) assets, released under CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier). `tools/build_people.py`, `tools/simplify_people.mjs` (which uses meshoptimizer, MIT) and `tools/build_people_tex.py` turn them into the files in `data/people/`.

## Map data

Streets, building outlines, water, parks and mapped trees are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), with extra building outlines from Google Open Buildings and Microsoft, through [Overture Maps](https://overturemaps.org) release 2026-12-16.0. Terrain comes from the open Terrain Tiles data set. The files in `data/` are a derived database under the ODbL.

What is estimated: most building heights (mapped for 184 of 2,857 buildings in Kinshasa, 1,084 of 4,822 in Lagos, 247 of 2,282 in Nairobi and 18 of 2,693 in Yaoundé), all building fronts and shop signs, most lamps, stalls and street trees, and the detail on landmarks. Mission places without a real counterpart sit on ordinary unnamed buildings.

To rebuild the maps: `python3 tools/fetch_overture.py`, then `python3 tools/build_maps.py <download folder> data`.
