import * as state from '@digitalsamba/state'

const originalNodeEnv = process.env.NODE_ENV
const originalBroadcastChannel = globalThis.BroadcastChannel

async function loadWithBroadcastChannel(channelClass: unknown) {
	// The module doesn't open a channel when NODE_ENV is 'test'.
	process.env.NODE_ENV = 'production'
	globalThis.BroadcastChannel = channelClass as typeof BroadcastChannel
	jest.resetModules()
	// A second copy of this package logs an error.
	jest.doMock('@digitalsamba/state', () => state)
	return await import('./TLUserPreferences')
}

afterEach(() => {
	process.env.NODE_ENV = originalNodeEnv
	globalThis.BroadcastChannel = originalBroadcastChannel
	window.localStorage.clear()
})

describe('user preferences', () => {
	it('still update when the browser refuses to open a BroadcastChannel', async () => {
		const { getUserPreferences, setUserPreferences } = await loadWithBroadcastChannel(
			class {
				constructor() {
					throw new DOMException('The operation is insecure.', 'SecurityError')
				}
			}
		)

		setUserPreferences({ id: 'user', isDarkMode: true })

		expect(getUserPreferences()).toEqual({ id: 'user', isDarkMode: true })
	})

	it('are sent to other tabs when the BroadcastChannel opens', async () => {
		const postMessage = jest.fn()
		const { setUserPreferences } = await loadWithBroadcastChannel(
			class {
				addEventListener() {
					// this tab receives nothing
				}
				postMessage = postMessage
			}
		)

		setUserPreferences({ id: 'user', isDarkMode: true })

		expect(postMessage).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ user: { id: 'user', isDarkMode: true } }),
			})
		)
	})
})
