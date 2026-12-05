# Xbox Remote

DART Platform user-command module that jogs a Doosan robot from an Xbox controller. The task opens a TCP listener on the controller. A PC script reads the controller and sends the same command strings as the original `robot_xbox.py` sample.

## Layout

- `com.dsg.xboxremote` is the DART module.
- `pc/pc_xbox.py` is the Windows client.
- `doosan-robotics-xbox-main` is the original sample. This module does not use the PowerUp `remote` library. The task accepts the command strings itself.

## Build

From `com.dsg.xboxremote`:

```
npm install
npm run build
```

Install `output/com.dsg.xboxremote_1.0.0.dm` in DART Platform, or open this folder in DART-IDE and build there.

## Run

1. Open **Xbox Remote** and set workspace limits for this cell. Save.
2. Leave **Move to home** off until the six joint values are a taught pose for this robot.
3. Turn on **Apply TCP** only when that tool name already exists. The original sample used a tool named `Camera`.
4. In Task Editor, add the **Xbox Remote** command and run the task. The pendant waits until the PC connects.
5. On the PC, with the controller plugged in:

```
pip install -r pc/requirements.txt
python pc/pc_xbox.py --ip <controller-ip> --port 9225
```

Stop the task from the pendant to end the listener.

## Controls

| Control | Motion |
| --- | --- |
| D-pad up / down | Z toward Z max / Z min |
| D-pad left / right | Y toward Y min / Y max |
| A / B | X toward X min / X max |
| LB / RB | Pitch toward pitch max / pitch min |
| LT / RT | Roll toward roll max / roll min |
| Back | Toggle fixed aim |
| Y / X | Speed up / speed down by 10% |
| Start | Fast relative zoom, only if that option is saved on |

Releasing the last held motion control sends `stop_motion()`.

A held direction keeps moving until the button is released or the limit is reached. Confirm the limits and start at a low speed percent.
