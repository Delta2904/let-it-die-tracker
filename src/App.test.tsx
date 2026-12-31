import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('shows the app name and version', () => {
  render(<App />)

  expect(screen.getByRole('heading').textContent).toBe('Let It Die Tracker')
  expect(screen.getByText(/^Version/).textContent).toBe('Version 0.1.0')
})
