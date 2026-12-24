import { Editor, createShapeId, noop } from '@digitalsamba/editor'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { flushSync } from 'react-dom'
import { Tldraw } from '../lib/Tldraw'
import * as Dialog from '../lib/ui/components/primitives/Dialog'
import { TLUiDialogsContextType, useDialogs } from '../lib/ui/hooks/useDialogsProvider'

// Between two listeners of a real key press, React renders what the first one changed.
// A simulated press gives it no chance to, so do it on the way from the document, where
// Radix listens, to the editor's container.
const renderBetweenListeners = () => flushSync(noop)

let originalFetch: typeof window.fetch
beforeEach(() => {
	document.body.addEventListener('keydown', renderBetweenListeners, true)
	originalFetch = window.fetch
	window.fetch = jest
		.fn()
		.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) } as Response)
})

afterEach(() => {
	document.body.removeEventListener('keydown', renderBetweenListeners, true)
	window.fetch = originalFetch
})

async function renderWithMainMenuOpen(prepare: (editor: Editor) => void) {
	let editor!: Editor
	render(<Tldraw autoFocus onMount={(e) => void (editor = e)} />)
	const trigger = await screen.findByTestId('main.menu')

	act(() => prepare(editor))
	await act(async () => {
		trigger.focus()
		fireEvent.keyDown(trigger, { key: 'Enter', keyCode: 13 })
	})
	act(() => void fireEvent.keyUp(document.activeElement!, { key: 'Enter', keyCode: 13 }))
	await screen.findByRole('menu')
	expect(editor.openMenus).toContain('main menu')
	act(() => jest.advanceTimersByTime(100))

	return editor
}

async function pressEscape() {
	await act(async () => {
		fireEvent.keyDown(document.activeElement!, { key: 'Escape', keyCode: 27 })
	})
	// A quick tap releases the key before Radix returns focus, which it does in a timeout
	act(() => void fireEvent.keyUp(document.activeElement!, { key: 'Escape', keyCode: 27 }))
	act(() => jest.runOnlyPendingTimers())
}

function pressBackspace() {
	act(() => void fireEvent.keyDown(document.activeElement!, { key: 'Backspace', keyCode: 8 }))
	act(() => void fireEvent.keyUp(document.activeElement!, { key: 'Backspace', keyCode: 8 }))
}

describe('pressing Escape while a menu is open', () => {
	it('closes the menu and keeps the selection', async () => {
		const id = createShapeId('box')
		const editor = await renderWithMainMenuOpen((editor) => {
			editor.createShapes([{ id, type: 'geo' }]).select(id)
		})

		await pressEscape()

		expect(screen.queryByRole('menu')).toBeNull()
		expect(editor.selectedShapeIds).toEqual([id])
	})

	it('closes the menu and keeps the current tool', async () => {
		const editor = await renderWithMainMenuOpen((editor) => {
			editor.setCurrentTool('draw')
		})

		await pressEscape()

		expect(screen.queryByRole('menu')).toBeNull()
		expect(editor.currentToolId).toBe('draw')
	})

	it('leaves the keyboard shortcuts working', async () => {
		const id = createShapeId('box')
		const editor = await renderWithMainMenuOpen((editor) => {
			editor.createShapes([{ id, type: 'geo' }]).select(id)
		})

		await pressEscape()
		pressBackspace()

		expect(editor.currentPageShapes).toHaveLength(0)
	})

	it('reaches the editor again once the menu is closed', async () => {
		const id = createShapeId('box')
		const editor = await renderWithMainMenuOpen((editor) => {
			editor.createShapes([{ id, type: 'geo' }]).select(id)
		})

		await pressEscape()
		await pressEscape()

		expect(editor.selectedShapeIds).toEqual([])
	})
})

describe('closing a dialog', () => {
	async function renderWithDialogOpen() {
		let editor!: Editor
		let dialogs!: TLUiDialogsContextType
		const GrabDialogs = () => {
			dialogs = useDialogs()
			return null
		}
		render(
			<Tldraw autoFocus onMount={(e) => void (editor = e)}>
				<GrabDialogs />
			</Tldraw>
		)
		await screen.findByTestId('main.menu')

		const id = createShapeId('box')
		act(() => void editor.createShapes([{ id, type: 'geo' }]).select(id))
		await act(async () => {
			dialogs.addDialog({
				component: () => (
					<Dialog.Header>
						<Dialog.Title>Test dialog</Dialog.Title>
						<Dialog.CloseButton />
					</Dialog.Header>
				),
			})
		})
		await screen.findByRole('dialog')

		return editor
	}

	it.each([
		['Escape', pressEscape],
		[
			'the close button',
			async () => {
				await act(async () => void fireEvent.click(screen.getByTestId('dialog.close')))
				act(() => jest.runOnlyPendingTimers())
			},
		],
	])('with %s leaves the keyboard shortcuts working', async (_name, close) => {
		const editor = await renderWithDialogOpen()

		await close()
		expect(screen.queryByRole('dialog')).toBeNull()
		expect(editor.selectedShapeIds).toHaveLength(1)

		pressBackspace()
		expect(editor.currentPageShapes).toHaveLength(0)
	})
})
