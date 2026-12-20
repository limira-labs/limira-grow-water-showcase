# Limira Grow Water

[English](README.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md)

**Automatic watering for three pots from one tank.**

![Limira Grow Water, sage enclosure, front view](media/sage_front.jpg)

On the sunny side the soil is already dry, while in the shade it is still wet. Limira Grow Water checks every pot separately. You choose at what moisture level watering starts and when it stops.

**We are developing a pilot batch.** The device is not for sale yet. The pictures show computer models of the enclosure.

## How watering works

1. Two sensors in each pot check the soil near the surface and deeper down.
2. When it is time to water, the device pumps water from the shared tank. If several plants need water at once, they get it one after another.
3. If a sensor finds water in the saucer, watering of that pot stops. If too little water is left in the tank, watering stops for all pots.

A weight sensor under the tank shows how much water is left and how much each pot uses.

## What you see on your phone

Open the device page in a browser on your home Wi-Fi. It shows sensor readings and an event log. Watering itself needs no internet and no subscription. Settings can be changed with the knob and the screen on the enclosure.

![Screen and control knob on the lid](media/sage_screen.jpg)

## Connections

Front: 12 V power, pump switch, tank (TANK), temperature sensor (TEMP). Rear: tank scale (SCALE) and three pots (POT 1, POT 2, POT 3).

![Rear panel: SCALE, POT 1–3](media/sage_rear.jpg)

## Enclosure colours

| | | |
|---|---|---|
| ![Graphite](media/graphite_front.jpg) | ![Ocean](media/ocean_front.jpg) | ![Sand](media/sand_front.jpg) |
| Graphite | Ocean | Sand |
| ![Terracotta](media/terracotta_front.jpg) | ![Two-tone](media/twotone_front.jpg) | ![Sage, top view](media/sage_top.jpg) |
| Terracotta | Two-tone | Sage, top view |

## How we test the device

Before ordering a batch we test the device's behaviour on a simulator: 34 scenarios, including an empty tank, a wet saucer, a failed sensor and lost connection to the scale. In one scenario the saucer of the second pot was wet before watering started, and only the first and third pots got water.

We offer the same pre-production testing to clients we develop devices for.

## Development

The device is developed by the Limira WebWave studio: circuit, firmware, enclosure and preparation for production. About the studio and custom device development: [limirawebwave.com](https://limirawebwave.com/#electronics).

All rights reserved. The Limira name and logo belong to the project author. Source code, schematics and enclosure files are not published in this repository.
