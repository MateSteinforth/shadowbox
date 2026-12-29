import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'preact/hooks';
import { deviceSkuAtom } from '~/atoms/deviceSku';
import Button from '~/components/ui/Button';
import { BASE_URL, SKU_EP40 } from '~/lib/constants';
import Dialog from '../../components/ui/Dialog';

function RiddimDialog() {
  const [open, setOpen] = useState(false);
  const deviceSku = useAtomValue(deviceSkuAtom);

  useEffect(() => {
    if (deviceSku && !localStorage.getItem('riddim-dialog-shown') && deviceSku === SKU_EP40) {
      setOpen(true);
    }
  }, [deviceSku]);

  const handleClose = () => {
    localStorage.setItem('riddim-dialog-shown', 'true');
    setOpen(false);
  };

  return (
    <Dialog isOpen={open} onClose={handleClose}>
      <div className="flex flex-col gap-4 min-w-0">
        <img src={`${BASE_URL}riddim.png`} alt="Riddim Logo" className="w-20" />
        <p>
          You are using an EP-40 Riddim. You can view and export its projects, but not edit them,
          and some features are not exported yet.
        </p>
        <div className="flex gap-4 justify-end mt-6">
          <Button onClick={() => setOpen(false)} variant="secondary">
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default RiddimDialog;
