import { act, renderHook } from '@testing-library/react'
import { useLocalStorageState } from './useLocalStorageState'

afterEach(() => {
	jest.restoreAllMocks()
	localStorage.clear()
})

describe('useLocalStorageState', () => {
	it('updates the value when the browser refuses access to localStorage', () => {
		jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
			throw new DOMException('The operation is insecure.', 'SecurityError')
		})
		const { result } = renderHook(() => useLocalStorageState('minimap', true))

		act(() => result.current[1](false))

		expect(result.current[0]).toBe(false)
	})

	it('restores the stored value', () => {
		const first = renderHook(() => useLocalStorageState('minimap', true))
		act(() => first.result.current[1](false))

		const second = renderHook(() => useLocalStorageState('minimap', true))

		expect(second.result.current[0]).toBe(false)
	})
})
