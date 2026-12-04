# Wings Not Included

A lighthearted 3D island delivery game built for the browser. Fly passengers and packages between five island towns, earn coins, and upgrade from a puddle jumper to an airliner.

## Play locally

Serve this directory with any static web server, for example `npx serve .`, and open the resulting URL. All game assets, including Three.js, are local. Plane upgrades and coins are saved in browser local storage.

## Publish on GitHub Pages

Push this directory to a GitHub repository. In the repository settings, open **Pages** and choose **Deploy from a branch**, then select the default branch and `/ (root)`. The game uses relative asset paths and works under a repository subpath.

Controls: W/S to climb/descend, A/D to steer, Space to land at a nearby airstrip or take off. Select a job on the town board, then land at its destination to collect the reward.
