# Village sounds

Everything heard has a cause on the map. Sounds are drawn in code when needed (`sound-voices.js`), so there is nothing to download or license. Listening only reads the village: it never changes the simulation or a save.

- **Single sounds** (`village-sounds.js`): a blow is heard when the resident's tool lands, using the gesture on screen. A building site sounds of stone, earth, timber or tiles depending on its materials and progress. Hens and goats call by day, about three and a half times as often once feed or water runs out. A hen cackles when an egg is laid. Wild animals call only while the hourly survey has them on the map. Thunder needs a storm of severity .55 or more.
- **Beds** (`soundscape.js`): wind, rain, downpour above 4 mm an hour, rain on roofs near the camera, surf, a pot on the stove and the fire circle.
- **Distance:** each sound has a reach in metres. Farther sounds are quieter and duller, and pan with the camera. Zooming out quietens the village.
- **Speed:** each sound has a shortest pause between repeats and at most ten play at once, so 16× stays a murmur. Pausing stops everything but weather and surf.
- **Volume:** village sounds start at 40 of 100, and only after the player's first click or key press, as browsers require. A saved setting always wins, including a saved 0. Work whistles and nearby forró lower the village for a moment.

Levels are set in `SOUNDS` and `soundLevels`. All waves leave `sound-voices.js` equally loud, so those numbers alone decide the mix. A hammer next to the camera is about 2 dB above a button click, ordinary rain about 6 dB below one.

Hear each sound and six mixed scenes in the **Sound room**: View & options → Developer tools, or `/v2/sound-room.html`. Animal calls are approximations, not recordings.
