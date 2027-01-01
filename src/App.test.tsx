import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('shows the app name and version', () => {
  render(<App />)

  expect(screen.getByText('Let It Die Tracker')).toBeTruthy()
  expect(screen.getByText(/^Version/).textContent).toBe('Version 0.1.0')
})
