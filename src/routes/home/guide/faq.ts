export const FAQ = [
  {
    question: `Is it safe to edit projects on my device?`,
    answer: `<p>Your changes are sent to the device when you press Send now, or automatically when Auto is on. Before that the app checks the project and keeps a backup in your browser. Afterwards it reads everything back and compares it. Undo also undoes changes that were already sent, and you can restore or download the backups on the Backups page.</p><p>Sending takes about ten seconds and interrupts the sound, so Auto waits while the device is playing. If you changed something on the device in the meantime, both changes are kept. If you changed the same pad or pattern in both places, nothing is sent and the app tells you.</p><p>Samples are written when you press Send under Pads, Kits. Overwriting or deleting a sample shows a warning first and cannot be undone, because these backups do not contain samples. Use "Back up everything" on the Backups page to save all projects and samples in one file.</p><p>The project format is not documented by Teenage Engineering, so some risk remains. Make a full backup with the official EP Sample Tool before you start.</p>`,
  },
  {
    question: `Which devices can I use?`,
    answer: `<p>Editing works with the EP-133. Projects of the EP-1320 and EP-40 can be viewed and exported.</p><p>To connect a device you need a browser that can reach MIDI devices, such as Chrome or Edge on a computer, or Chrome on Android. iPhones and iPads cannot connect to it.</p>`,
  },
  {
    question: `Why does the exported project sound different from the device?`,
    answer: `<p>The device has its own effects and time stretching that a DAW cannot reproduce exactly, and fader automation is not exported yet. If you want the real sound, export WAV stems, or choose the Ableton format and record the real audio of each group.</p>`,
  },
  {
    question: `Can I export the audio of my tracks?`,
    answer: `<p>Yes, per group. Choose WAV stems on the Export page to get one file per group for any DAW. Or choose the Ableton format and enable "Record real audio of each group". The device can only stream one stereo mix over USB, so the app plays every scene once per group and records it in real time, with effects. In an Ableton project the recordings are audio tracks, and the MIDI tracks are muted. It works with the EP-133 on OS 2.5 or newer.</p><p>To solo a group, the app temporarily overwrites a project slot of your choice and restores it afterwards. Make a full backup with the official EP Sample Tool first.</p>`,
  },
  {
    question: `My DAW is not supported. What can I do?`,
    answer: `<p>Export WAV stems for the real sound, or MIDI for the notes. Every DAW can open both. Many DAWs also support DAWproject.</p>`,
  },
  {
    question: `Can I use it without connecting my device?`,
    answer: `<p>Yes. Without a device Shadowbox opens a workspace by itself, so you can start right away. It holds nine projects and their samples in this browser. Project 1 has a small starter kit and a beat; press "Start empty" on the Start page to remove them. Drop your own sounds on the pads, open a <code>.pak</code> backup file, or copy everything from your connected EP-133. You can then edit, chop, build kits, preview and export without a device. A <code>.tar</code> project file is added as a project, but it contains no samples.</p><p>Changes in a workspace never reach your EP-133 by themselves. Connect it and press "Send to EP-133" to choose the projects. The app shows which samples it would overwrite before it writes anything.</p><p>The preview plays samples, trims, pitch, levels, envelopes and mute groups. It has no effects, compressor, sidechain or fader automation, and time stretching also changes the pitch. Recording the real sound of each group and live control need the device.</p><p>The browser can delete its data, for example when you clear website data. Press "Download .pak" to keep a copy.</p>`,
  },
  {
    question: `Does it work without internet?`,
    answer: `<p>Yes. After the first visit Shadowbox is stored in your browser, and the Start page shows "Works offline". Editing, exporting and connecting your device then work without internet.</p><p>In Chrome and Edge you can also press "Install app" on the Start page to get its own window and icon. If you do not see the button, look for "Install" in the browser menu, or the app is installed already.</p><p>When you are online and there is a new version, a bar at the top lets you choose when to update.</p>`,
  },
  {
    question: `Why does a sample or change wait while the device is playing?`,
    answer: `<p>The EP-133 can crash when playback stops while the app is reading or writing files. So the app does one at a time: loading samples, selecting groups on the device and sending changes wait until you press Stop. If you start playback on the device itself, stop it before you send changes.</p>`,
  },
  {
    question: `The device stopped answering or does not show up. What can I do?`,
    answer: `<p>Turn the EP-133 off, unplug the USB cable, plug it in and turn it on again. Then reload this page. Close other tabs and apps that talk to the device, such as the EP Sample Tool.</p><p>If a project looks wrong afterwards, restore it on the Backups page. The Device log under About shows what the app sent last.</p>`,
  },
  {
    question: `I found a bug. What should I do?`,
    answer: `<p>Copy the Device log under About, and open an issue with it on <a href="https://github.com/MateSteinforth/shadowbox/issues" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>`,
  },
  {
    question: `Is this officially approved by Teenage Engineering?`,
    answer: `<p>No. This is an open source project made by fans and is not affiliated with or authorized by Teenage Engineering.</p>`,
  },
];
