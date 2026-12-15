# CF Transport Ship — source and credits

- Resource page: https://gamebanana.com/mods/111054
- Download: https://gamebanana.com/dl/288721
- Original archive: `cf_transport_ship_2.rar` (9,481,752 bytes)
- Archive MD5: `d1fa4c54cc8f59e65001d128ddc06900`
- Original map/game creator: **SmileGate**.
- Map, props and texture conversion, rig and NAV: **Riding crab snails**.
- Compile and screenshots: **ElysiumLeoSK**.
- Original posting location credited by the resource: **Baidu**.

The resource page's license field says: “SmileGate is on the porting whitelist. DO NOT TRASH. Original website location is on Baidu.” This is the uploader's porting statement, not an explicit general-purpose commercial license. No CC/CC0 license is claimed here; ownership remains with the respective owners.

## Local conversion

`scripts/import_transport_ship.py` verifies the archive checksum, reads the BSP brush faces and embedded VTF textures, converts axes and scale to meters, and writes `transport-ship.glb`, the six original skybox images, and `shared/transport-ship.json`.

The GLB contains 22,515 triangles and 54 textured material groups. Collision uses 771 convex brush volumes from the world BSP, including the original tunnels and doorways. `scripts/build_ship_nav.ts` generates walking routes from those volumes.

Changes: Source BSP to glTF conversion; VTF to PNG/JPEG conversion; engine-specific water surfaces replaced by a plain water material; small static Source props (lamps, clock, gutter) and the breakable glass entity are omitted. Original world geometry is retained, including painted and textured signs. Source lighting, water simulation, breakable interactions and dynamic Source entities are not reproduced.

The downloadable files are served locally by this project. They are not hotlinked to a third-party CDN.
