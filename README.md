# Wings Not Included

A lighthearted 3D island delivery game built for the browser. Fly passengers and packages between five island towns, build your reputation, and upgrade from a puddle jumper to an airliner.

## Play locally

Serve this directory with any static web server, for example `npx serve .`, and open the resulting URL. Three.js is bundled. Your coins, reputation, fleet, and equipped parts are saved in browser local storage.

## Flying and upgrades

- Hold **Shift** to raise throttle or **Ctrl** to lower it. **+** and **−** also work. Steer with **A/D**, brake on the ground with **S**, and use **W/S** to climb or descend in the air. Press **C** to change chase-camera distance.
- Taxi to a striped runway end, point down the centerline, raise throttle to at least 60%, and hold **W** for the takeoff roll.
- To land, approach along the north–south runway centerline. Reduce throttle and descend gently until the wheels touch down. Once stopped near the runway or apron, press **Space** to open airport services.
- Complete jobs to earn coins and reputation. At Sunny Side’s home hangar, choose a plane and buy or swap its nose, wings, and engine. Wings improve turning, engines increase top speed, and nose shapes change the aircraft’s appearance. Owned parts can be re-equipped for free.

## Publish on GitHub Pages

Push this directory to a GitHub repository. In the repository settings, open **Pages** and choose **Deploy from a branch**, then select the default branch and `/ (root)`. The game uses relative asset paths and works under a repository subpath.
