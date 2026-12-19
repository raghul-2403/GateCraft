# GateCraft (Lite)

A vanilla HTML, CSS and JavaScript circuit simulator. Open index.html directly in Chrome or serve the folder as a static site. No build or dependencies.

![Half adder and timing diagram in dark mode](docs/dark.png)
![SR latch in light mode](docs/light.png)

## Try it

- The half adder starts with A high and B low. Turn B on and wait two ticks for Sum to go low and Carry to light up.
- Pause and load SR latch. Switch Reset on for two steps, turn it off and keep stepping. Q stays low. Pulse Set the same way to restore Q. Avoid asserting both inputs together. Simultaneous release can produce alternating outputs in this ideal synchronous model.
- Add a component from the palette. Drag its body or focus it and use the arrow keys. Scroll the workspace to reach the full 1200 × 720 board.
- Choose the right pin, then a left pin. Reconnecting an occupied input replaces its wire. Escape cancels wiring. Click a wire to disconnect it or select a gate and press Delete.
- Step pauses playback and advances once. The clock flips each tick, giving a 1 Hz square wave at two ticks per second. The timing diagram tracks inputs, clocks and LEDs for up to 32 samples.
- Ctrl+Z and Ctrl+Y restore structural edits including preset changes. Editing the graph starts a fresh trace. Use Export JSON for a portable copy.

## Question 01

Open your stepSimulation function and walk me through two ticks of an SR-Latch using your actual variables. What would break in your code if you updated the wire values directly instead of using a second buffer?

In [script.js](script.js), preset(true) starts NOR 3 (Q) at 1 and NOR 4 at 0. Turn Reset on with Set still low. stepSimulation() copies each output into previous and fills inputs from the wire endpoints. Missing inputs read as zero.

| Tick | inputs for 3 | inputs for 4 | nextStates for 3 and 4 |
| --- | --- | --- | --- |
| 1 | [1, 0] | [1, 0] | 0, 0 |
| 2 | [1, 0] | [0, 0] | 0, 1 |

Only after evaluating every gate does the final loop commit nextStates to g.value. The LEDs read the preceding outputs too, so they lag by one tick. Reading and writing live outputs in a single pass would let gate 4 see the new zero from gate 3 on tick 1. Reversing iteration order could change the result. The two maps keep propagation to one connection per tick without recursion.

## Question 02

When I delete a gate that has 3 wires attached, show me everything you clean up in your state and on the screen. Also, after I import a saved JSON file and place a new gate, how do you stop its ID from clashing with the imported ones?

For the half adder's XOR, removeGate() filters out gate 3 and all wires where from or to equals 3. That drops both incoming wires and the wire to Sum. edit() keeps the previous board for undo and clears redo. refresh() resets selection, pending wiring, dragging, tick count and trace history. render() rebuilds the nodes, SVG paths and indicators. save() overwrites the local snapshot. Sum reads zero on the next tick.

valid() rejects duplicate IDs and missing endpoints. add() uses the largest existing ID plus one, starting at 1 on an empty board. It refuses IDs above one billion.

## JSON format

The same version 1 object is used for downloads and localStorage under gatecraft.v1.

```json
{
  "version": 1,
  "gates": [
    {"id": 1, "type": "Input", "x": 80, "y": 120, "label": "A", "value": 1},
    {"id": 2, "type": "LED", "x": 400, "y": 120, "label": "Sum", "value": 1}
  ],
  "wires": [{"from": 1, "to": 2, "pin": 0}]
}
```

Coordinates are top-left pixels on a 20 px grid. Each value is a bit. Each wire links one source ID to a destination ID and zero-based input pin. Outputs can fan out. An input accepts one driver. Playback settings, history and undo snapshots are session-only.

[Local Chrome check results](docs/browser-check.txt)
