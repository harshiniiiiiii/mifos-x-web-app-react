/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { AppBreadCrumbs } from '@/components/custom/breadcrumbs/AppBreadCrumbs'

import { FundsApi } from '@/fineract-api'
import { getConfiguration } from '@/lib/fineract-openapi'

const fundsApi = new FundsApi(getConfiguration())

const EditFunds = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const fundId = Number(id)
  const isValidId = Boolean(id) && Number.isSafeInteger(fundId) && fundId > 0

  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const mountedRef = useRef(true)
  const fetchTokenRef = useRef(0)
  const submitTokenRef = useRef(0)

  const [formData, setFormData] = useState({
    name: '',
    externalId: '',
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // fetch fund details to pre-fill form
  const fetchFund = useCallback(async () => {
    const token = ++fetchTokenRef.current
    if (!isValidId) {
      setLoading(false)
      setHasLoaded(false)
      setLoadError('Invalid fund ID.')
      return
    }

    setLoading(true)
    setHasLoaded(false)
    setLoadError(null)
    setSubmitError(null)

    try {
      const res = await fundsApi.retrieveFund(fundId)
      if (!mountedRef.current || fetchTokenRef.current !== token) return
      setFormData({
        name: res.data.name ?? '',
        externalId: res.data.externalId ?? '',
      })
      setHasLoaded(true)
    } catch (err) {
      if (!mountedRef.current || fetchTokenRef.current !== token) return
      console.error('Failed to fetch fund', err)
      setLoadError('Failed to load fund.')
    } finally {
      if (mountedRef.current && fetchTokenRef.current === token) {
        setLoading(false)
      }
    }
  }, [fundId, isValidId])

  useEffect(() => {
    fetchFund()
  }, [fetchFund])

  // handle fund update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValidId || !hasLoaded || loading || submitting) return

    const trimmedName = formData.name.trim()
    if (!trimmedName) {
      setSubmitError('Fund name is required.')
      return
    }

    const token = ++submitTokenRef.current
    setSubmitting(true)
    setSubmitError(null)

    try {
      await fundsApi.updateFund(fundId, {
        name: trimmedName,
        externalId: formData.externalId.trim() || undefined,
      })
      if (!mountedRef.current || submitTokenRef.current !== token) return
      navigate('/organization/manage-funds')
    } catch (err) {
      if (!mountedRef.current || submitTokenRef.current !== token) return
      console.error('Failed to update fund', err)
      setSubmitError('Failed to update fund.')
    } finally {
      if (mountedRef.current && submitTokenRef.current === token) {
        setSubmitting(false)
      }
    }
  }

  return (
    <div className="min-h-screen px-6 py-10 max-w-7xl mx-auto text-[15px]">
      <AppBreadCrumbs
        items={[
          { label: 'Home', href: '/home' },
          { label: 'Organization', href: '/organization' },
          { label: 'Manage Funds', href: '/organization/manage-funds' },
          { label: id ?? '', href: `/organization/manage-funds/${id}` },
          { label: 'Edit', current: true },
        ]}
      />

      <div className="bg-white dark:bg-zinc-900 rounded-md border p-8 shadow max-w-2xl mx-auto">
        <h2 className="text-2xl font-semibold mb-6">Edit Funds</h2>

        {loadError && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            <span>{loadError}</span>
            {isValidId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchFund}
                disabled={loading}
              >
                Retry
              </Button>
            )}
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            {submitError}
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Loading fund...
          </div>
        ) : (
          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Fund Name */}
            <div className="space-y-2">
              <Label htmlFor="fund-name">Name*</Label>
              <Input
                id="fund-name"
                value={formData.name}
                onChange={e => {
                  setSubmitError(null)
                  setFormData(prev => ({ ...prev, name: e.target.value }))
                }}
                disabled={!hasLoaded || submitting}
                required
              />
            </div>

            {/* External Id */}
            <div className="space-y-2">
              <Label htmlFor="fund-external-id">External Id</Label>
              <Input
                id="fund-external-id"
                value={formData.externalId}
                onChange={e => {
                  setSubmitError(null)
                  setFormData(prev => ({
                    ...prev,
                    externalId: e.target.value,
                  }))
                }}
                disabled={!hasLoaded || submitting}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-4 pt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/organization/manage-funds')}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#1074b9] hover:bg-[#1074c9] text-white"
                disabled={!hasLoaded || loading || submitting}
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default EditFunds
