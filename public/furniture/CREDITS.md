# Furniture models

The 3D models (`.glb`), the pictures made from them (`.webp`) and the sizes in `src/data/furniture.json` are from **Amazon Berkeley Objects (ABO)**,
https://amazon-berkeley-objects.s3.amazonaws.com/index.html, under the Creative Commons Attribution 4.0 licence (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/.

- Credit for the data, images and 3D models: Amazon.com
- Credit for building the dataset: Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com), Jasmine Collins and Jitendra Malik (UC Berkeley)

Changes made: fewer triangles, smaller textures, compressed files, new pictures, shorter names. Neither Amazon nor the makers endorse this app.

To add one: put `<id>.glb` (metres, back along -z, front towards +z) and `<id>.webp` (320 × 260, see-through) here and a line in `src/data/furniture.json`.
Only add models whose licence lets them be shared: this repository is public.
