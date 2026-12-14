/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import EditFunds from '../EditFunds'

const { mockRetrieveFund, mockUpdateFund, mockNavigate } = vi.hoisted(() => ({
  mockRetrieveFund: vi.fn(),
  mockUpdateFund: vi.fn(),
  mockNavigate: vi.fn(),
}))

vi.mock('@/fineract-api', () => ({
  Configuration: vi.fn(),
  FundsApi: vi.fn().mockImplementation(function () {
    return {
      retrieveFund: mockRetrieveFund,
      updateFund: mockUpdateFund,
    }
  }),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const renderPage = (initialEntry = '/organization/manage-funds/7/edit') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/organization/manage-funds/:id/edit"
          element={<EditFunds />}
        />
      </Routes>
    </MemoryRouter>
  )

describe('EditFunds', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state while fetching fund', () => {
    mockRetrieveFund.mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByText('Loading fund...')).toBeTruthy()
  })

  it('shows load error with retry and keeps Submit disabled on failure', async () => {
    mockRetrieveFund.mockRejectedValueOnce(new Error('Network error'))

    renderPage()

    expect(await screen.findByText('Failed to load fund.')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement)
        .disabled
    ).toBe(true)

    mockRetrieveFund.mockResolvedValueOnce({
      data: { id: 7, name: 'Donor Fund', externalId: 'EXT-7' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => {
      expect((screen.getByLabelText('Name*') as HTMLInputElement).value).toBe(
        'Donor Fund'
      )
    })
    expect(
      (screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement)
        .disabled
    ).toBe(false)
  })

  it('rejects whitespace-only fund name without calling updateFund', async () => {
    mockRetrieveFund.mockResolvedValueOnce({
      data: { id: 7, name: 'Donor Fund', externalId: 'EXT-7' },
    })

    renderPage()

    await waitFor(() => {
      expect((screen.getByLabelText('Name*') as HTMLInputElement).value).toBe(
        'Donor Fund'
      )
    })

    fireEvent.change(screen.getByLabelText('Name*'), {
      target: { value: '   ' },
    })
    fireEvent.submit(
      screen.getByRole('button', { name: 'Submit' }).closest('form')!
    )

    expect(await screen.findByText('Fund name is required.')).toBeTruthy()
    expect(mockUpdateFund).not.toHaveBeenCalled()
  })

  it('submits updated fund and navigates to list on success', async () => {
    mockRetrieveFund.mockResolvedValueOnce({
      data: { id: 7, name: 'Donor Fund', externalId: 'EXT-7' },
    })
    mockUpdateFund.mockResolvedValueOnce({})

    renderPage()

    await waitFor(() => {
      expect((screen.getByLabelText('Name*') as HTMLInputElement).value).toBe(
        'Donor Fund'
      )
    })

    fireEvent.change(screen.getByLabelText('Name*'), {
      target: { value: '  Updated Fund  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() => {
      expect(mockUpdateFund).toHaveBeenCalledWith(7, {
        name: 'Updated Fund',
        externalId: 'EXT-7',
      })
    })
    expect(mockNavigate).toHaveBeenCalledWith('/organization/manage-funds')
  })

  it('does not navigate when unmounted before update resolves', async () => {
    mockRetrieveFund.mockResolvedValueOnce({
      data: { id: 7, name: 'Donor Fund', externalId: 'EXT-7' },
    })

    let resolveUpdate: () => void = () => {}
    mockUpdateFund.mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          resolveUpdate = resolve
        })
    )

    const { unmount } = renderPage()

    await waitFor(() => {
      expect((screen.getByLabelText('Name*') as HTMLInputElement).value).toBe(
        'Donor Fund'
      )
    })

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    unmount()
    resolveUpdate()

    await Promise.resolve()
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
