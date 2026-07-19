import { dom } from '../app.js';

export function updateBalance(amount) {
  const current = parseFloat(dom.balanceDisplay.textContent.replace('₦', ''));
  dom.balanceDisplay.textContent = `₦${(current + amount).toFixed(2)}`;
}

export function setBalance(amount) {
  dom.balanceDisplay.textContent = `₦${amount.toFixed(2)}`;
}

export function getBalance() {
  return parseFloat(dom.balanceDisplay.textContent.replace('₦', ''));
}
