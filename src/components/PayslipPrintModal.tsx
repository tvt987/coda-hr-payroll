import { PayslipModal, type PayslipTarget } from './PayslipModal';
import type { Lang } from '../i18n/translations';

export type { PayslipTarget };

interface PayslipPrintModalProps {
  target: PayslipTarget | null;
  lang: Lang;
  onClose: () => void;
}

export function PayslipPrintModal(props: PayslipPrintModalProps) {
  return <PayslipModal {...props} />;
}

export default PayslipPrintModal;
