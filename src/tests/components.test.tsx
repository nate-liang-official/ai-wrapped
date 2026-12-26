// @vitest-environment jsdom
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Engine } from '../data/engine';
import { Receipts } from '../components/Receipts';
import { NumberReveal, Switch } from '../components/ui';
import { prefs } from './fixtures';
beforeAll(() => { HTMLDialogElement.prototype.showModal ??= function () { this.open = true; }; HTMLDialogElement.prototype.close ??= function () { this.open = false; }; }); afterEach(cleanup);
test('receipts show definition, status and denominator', () => { const story = new Engine().story(prefs(), true); const close = vi.fn(); render(<Receipts story={story} scene={story.scenes.find((s) => s.id === 'clock')!} onClose={close} />); expect(screen.getByText('After midnight')).toBeTruthy(); expect(screen.getAllByText('Counted from your records').length).toBeGreaterThan(0); expect(screen.getByText(/fictional person/)).toBeTruthy(); fireEvent.click(screen.getByLabelText('Close')); expect(close).toHaveBeenCalled(); });
test('screen readers get the final number at once', () => { const { container } = render(<NumberReveal value={1234} text="1,234" animate />); expect(container.querySelector('.sr')!.textContent).toBe('1,234'); });
test('switch toggles', () => { const f = vi.fn(); render(<Switch label="Spending" checked={false} onChange={f} />); fireEvent.click(screen.getByRole('switch')); expect(f).toHaveBeenCalledWith(true); });
