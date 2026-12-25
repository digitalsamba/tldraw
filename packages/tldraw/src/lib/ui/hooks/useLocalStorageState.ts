import React from 'react'

/** @public */
export function useLocalStorageState<T = any>(key: string, defaultValue: T) {
	const [state, setState] = React.useState(defaultValue)

	React.useLayoutEffect(() => {
		let value = null
		try {
			value = localStorage.getItem(key)
		} catch {
			// do nothing
		}

		if (value) {
			try {
				setState(JSON.parse(value))
			} catch (e) {
				console.error(`Could not restore value ${key} from local storage.`)
			}
		}
	}, [key])

	const updateValue = React.useCallback(
		(setter: T | ((value: T) => T)) => {
			setState((s) => {
				const value = typeof setter === 'function' ? (setter as any)(s) : setter
				try {
					localStorage.setItem(key, JSON.stringify(value))
				} catch {
					// The browser can refuse storage. The value then lasts until unmount.
				}
				return value
			})
		},
		[key]
	)

	return [state, updateValue] as const
}
