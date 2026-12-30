import { useEffect, useRef } from 'preact/hooks';

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;

export type MidiKey = {
  note: number;
  velocity: number;
  isDevice: boolean;
  source: string;
};

function useMidiKeyboard({
  isEnabled,
  onPress,
  onRelease,
}: {
  isEnabled: boolean;
  onPress: (key: MidiKey) => void;
  onRelease: (source: string) => void;
}) {
  const handlersRef = useRef({ onPress, onRelease });
  handlersRef.current = { onPress, onRelease };

  useEffect(() => {
    if (!isEnabled || !navigator.requestMIDIAccess) {
      return;
    }
    let isCancelled = false;
    let access: MIDIAccess | null = null;
    const inputs = new Set<MIDIInput>();

    const handleMessage = (event: MIDIMessageEvent) => {
      const { data } = event;
      const port = event.currentTarget as MIDIInput;
      if (!data || data.length < 3) {
        return;
      }
      const [status, note, velocity] = data;
      const source = `midi-${port.id}-${status & 0x0f}-${note}`;
      const kind = status & 0xf0;
      if (kind === NOTE_ON && velocity > 0) {
        handlersRef.current.onPress({
          note,
          velocity,
          isDevice: port.name?.includes('EP-133') ?? false,
          source,
        });
      } else if (kind === NOTE_OFF || kind === NOTE_ON) {
        handlersRef.current.onRelease(source);
      }
    };

    const attach = () => {
      if (isCancelled || !access) {
        return;
      }
      for (const input of access.inputs.values()) {
        if (!inputs.has(input)) {
          inputs.add(input);
          input.addEventListener('midimessage', handleMessage);
        }
      }
    };

    navigator.requestMIDIAccess({ sysex: true }).then(
      (granted) => {
        access = granted;
        attach();
        if (!isCancelled) {
          granted.addEventListener('statechange', attach);
        }
      },
      () => {},
    );

    return () => {
      isCancelled = true;
      access?.removeEventListener('statechange', attach);
      for (const input of inputs) {
        input.removeEventListener('midimessage', handleMessage);
      }
    };
  }, [isEnabled]);
}

export default useMidiKeyboard;
