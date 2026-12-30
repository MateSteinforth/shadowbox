<img src="./docs/images/shadowbox.gif" alt="Shadowbox logo: a boxer made of dots, shadowboxing" width="200" />

# Shadowbox

Edit, play and back up your EP-133 projects in the browser, with or without the device, and export them to your DAW.

**Works offline.** Open it once and you need no internet, also with your EP-133 connected. You can [install it](#offline) like an app on Windows, macOS, Linux and Android.

![Pad editor](./public/shadowbox.png)

**This project is not affiliated with or officially authorized by Teenage Engineering.**

> Shadowbox is a modified version of [EP-133: Export To DAW](https://github.com/phones24/ep133-export-to-daw) by phones24, changed since December 2026 by Mate Steinforth. It adds the editor, a workspace that needs no device, a new interface and real group audio. Like the original, it is licensed under the [GNU AGPL v3](./LICENSE) and comes without any warranty.

## Editor

Edit the projects on a connected EP-133, or work without the device in a workspace that is stored in the browser. Projects of the EP-1320 and EP-40 can be viewed and exported.

- **Device log:** shows everything sent to the device and its answers, to copy or download when something goes wrong
- **Transport:** start and stop the project and set or tap the tempo from every page. A line shows the playing position in patterns, scenes and the song
- **Pads:** the pad and group you press on the device light up and are selected here, and choosing a group here selects it on the device. Tapping a pad plays it on the device, or in the browser while its changes are not sent yet
  - **Edit:** drop audio files onto pads, trim samples on the waveform and listen to the result, change samples, volume, pan, pitch, envelope, play mode and time stretch, and choose which pads mute each other
  - **Play:** play the pads or a keyboard over USB, play whole chords with one key, and move the effect X/Y live. In a workspace, record what you play on the pads, the keys or a MIDI keyboard into the open pattern, with count-in, click and quantize
  - **Chop:** cut a sample from the device or your computer at its hits, in equal parts or by hand, and spread it over up to 12 pads with a mute group. The sample is stored only once. Hear the chops loop at the project tempo, quantize, shuffle, reverse, repeat or replace them, and write the result as a pattern
  - **Kits:** drop your own audio files onto 12 pads, trim them, slice a loop across the pads at its hits or in equal parts, normalize, tune all samples to the same root note, and send them to the sample slots and pads of a group
  - **Samples:** upload any number of audio files to numbered slots, drag samples from the device or your computer onto pads, listen to, download and delete them, and find the ones no project uses
- **Song:** arrange scenes in song order, change which pattern each group plays, duplicate and delete scenes
- **Patterns:** add and delete notes with a click, move, resize and duplicate them alone or as a selection, change velocity, pitch and length, with a piano roll per pad. Quantize a selection or everything with adjustable strength and swing, humanize, vary and add fills

  ![Pattern editor](./docs/images/patterns.png)

- **Mixer:** channel strips with 12 fader settings per group, master effect, compressor and sidechain

  ![Mixer](./docs/images/mixer.png)

- **Export:** see [below](#export)
- **Workspace:** nine projects and their samples in the browser, without a device. It opens by itself when no EP-133 is connected, with a small starter kit and a hip-hop beat to try. Start empty, open a `.pak` file or copy everything from the EP-133, edit and preview, then send the projects you choose. The preview has no effects
- **Backups:** the previous version is kept before changes are sent, which you can restore or download. Back up any single project, or save and restore the whole device, with samples, as a `.pak` file
- **Guide:** button combos and system codes, with links to the official manual

Changes are sent to the device when you press Send now, or automatically with Auto, which waits while the device is playing. The app checks the project, stores a backup, writes it and reads it back to compare. Undo also works for changes that were already sent.

Samples are written when you press Send and deleted when you confirm Delete. Overwriting or deleting always shows a warning first, with the projects that use the sample. It cannot be undone, and the automatic backups contain projects but not samples. Use "Back up everything" on the Backups page first.

The project format is reverse engineered, so make a full backup with the EP Sample Tool first.

### Working with the device

- **Use one app at a time.** Close other Shadowbox tabs, the EP Sample Tool and similar apps. The EP-133 gets confused when two apps talk to it at once.
- **Play needs MIDI clock set to IN.** You do this once on the device: press SHIFT + ERASE, type 101, press ENTER. If the device stays silent, Shadowbox shows these steps next to the Play button.
- **Play may wait a few seconds** after a project was opened or sent. The EP-133 can hang and restart if it plays too soon after a file transfer.
- **Don't press Play on the device itself** while Shadowbox is loading or sending, for the same reason.
- **If the device shows `ERR LFS` or stops answering,** turn it off and on again. Shadowbox sends nothing more until it reconnects. Then check your projects, and use the Backups page if something is missing.

Tested with OS 2.6.1.

### Offline

After the first visit Shadowbox works without internet, also with your EP-133 connected. In Chrome and Edge, press "Install app" on the Start page to get its own window and icon on Windows, macOS, Linux and Android. New versions are installed when you press Update, never in the middle of your work.

### Browsers

Shadowbox works in browsers with WebMIDI, such as Chrome and Edge on a computer and Chrome on Android. It does not work on iPhones and iPads.

## Development

```sh
pnpm install
pnpm dev
```

To test on a real EP-133, connect it, close all other apps that use it and run this with a project number:

```sh
node scripts/device_test.mjs 5
```

It uploads and chops a sample, edits, sends and plays the project, then puts everything back and compares it. It needs Google Chrome and stores a backup of the project first. Set `CHROME_PATH` if Chrome is not in the default folder on a Mac.

Every screen has its own URL. To add one, add its path to `src/lib/paths.ts` and an entry to `src/routes/home/shell/views.ts`. Static hosts also need the path in `scripts/build_pages.sh`.

## Export

- Export projects directly from EP-133/EP-1320/EP-40 to:
  - Ableton Live 11+ (project with samples)
  - WAV stems (real audio of each group, for any DAW)
  - DAWproject (project + archived samples)
  - REAPER (project with samples)
  - MIDI (MIDI file + archived samples)
  - FastTracker 2 (XM module with embedded samples)
- Ableton Live:
  - Minimum version: 11.3.35
  - Supports all sampler features: envelope, trimming points, stretching, playback modes
  - Export as arrangements or session clips
  - Fader params
  - FX send/return
  - Track grouping: 4 groups, same as on the device
  - Any group can be exported as a Drum Rack track
  - Real audio of each group, recorded from the device over USB (EP-133 only, see [below](#real-group-audio))
- WAV stems (EP-133 only, see [below](#real-group-audio)):
  - One 24-bit WAV per group, recorded from the device with effects
  - All files start at zero and have the same length, so they line up in any DAW
  - Scenes follow each other in scene order. With more than one scene, you also get every scene as separate files
- DAWproject (universal DAW format created by Bitwig):
  - Export as arrangements with clips
  - Includes archived samples
  - Track grouping: 4 groups, same as on the device
- REAPER
  - Export arrangements
  - Basic sampler instrument has added to each track
  - Includes samples
  - Support track grouping
- MIDI:
  - Includes archived samples
  - Any group can be exported as a Drum Rack track
- FastTracker 2:
  - Exports selected scenes as a strict XM 1.04 module
  - Embeds mono 16-bit instruments with trim, reverse, pitch, volume, pan, loops and envelopes
  - Supports up to 32 dynamically allocated tracker channels
- Without the device: Drop a `.pak` or `.ppak` backup file to open it as a workspace, or view and export backups of the EP-1320 and EP-40
- Works [offline](#offline)

## Real group audio

The app can record the actual sound of the device, one group (A, B, C, D) at a time, with effects and fader automation. You get it as plain WAV stems for any DAW, or as audio tracks in an Ableton project, on top of the MIDI tracks. Those keep their notes and samplers but are muted.

The device only streams one stereo mix over USB, so the tool plays every scene once per group, with the other groups silenced, and records each pass in real time.

You need an EP-133 with OS 2.5 or newer, connected via USB, and a browser that is allowed to use the microphone (that is how it records USB audio).

1. Make a full backup with the EP Sample Tool.
2. Set MIDI clock to IN on the device: press SHIFT + ERASE, type 101, press ENTER.
3. Load the project, open Export and choose WAV stems or Ableton.
4. For Ableton, "Record real audio of each group" is on by default. Select an empty project slot for the temporary copy.
5. Click Export and don't touch the device until it's done.
6. Set MIDI clock back to off (SHIFT + ERASE, 100) if you don't need it.

Good to know:

- The selected slot is **temporarily overwritten**. Its content is downloaded as a `.tar` backup first and restored after recording. If restoring fails, the Export page shows a "Restore slot" button.
- Each group is recorded on its own, so effects that react to the full mix, like the compressor, can sound slightly different.
- WAV stems keep the effect tails at the end of each scene.
- Ableton arrangements loop like scenes do on the device. Effect tails are cut at the end of each scene, but the audio files contain 2 more seconds.

## Credits

The export, the parsers and the SysEx library were made by [phones24](https://github.com/phones24/ep133-export-to-daw). If you find the export useful, please consider [supporting phones24](https://ko-fi.com/phones24).
