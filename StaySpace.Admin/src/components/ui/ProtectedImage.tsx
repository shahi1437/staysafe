import React, { useEffect, useState } from 'react'
import apiClient, { resolveMediaUrl } from '../../lib/apiClient'

interface ProtectedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null
}

const isProtectedApiPath = (url?: string | null): boolean =>
  Boolean(url && (url.startsWith('/api/v1/') || url.includes('/client/tenant-compliance/files/') || url.includes('/documents/')))

export const ProtectedImage: React.FC<ProtectedImageProps> = ({ src, alt, ...rest }) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(() =>
    isProtectedApiPath(src) ? undefined : resolveMediaUrl(src)
  )

  useEffect(() => {
    if (!src) {
      setResolvedSrc(undefined)
      return
    }

    if (!isProtectedApiPath(src)) {
      setResolvedSrc(resolveMediaUrl(src))
      return
    }

    let cancelled = false
    let objectUrl: string | undefined

    const endpoint = src.startsWith('/api/v1/') ? src.slice('/api/v1'.length) : src
    apiClient
      .get(endpoint, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(res.data)
        setResolvedSrc(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setResolvedSrc(undefined)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src])

  if (!resolvedSrc) {
    return <div className={rest.className} aria-label={alt || 'Protected document'} />
  }

  return <img src={resolvedSrc} alt={alt} {...rest} />
}

export async function openProtectedDocument(url?: string | null): Promise<void> {
  if (!url) return
  if (!isProtectedApiPath(url)) {
    const resolved = resolveMediaUrl(url)
    if (resolved) window.open(resolved, '_blank', 'noopener,noreferrer')
    return
  }

  const endpoint = url.startsWith('/api/v1/') ? url.slice('/api/v1'.length) : url
  const res = await apiClient.get(endpoint, { responseType: 'blob' })
  const objectUrl = URL.createObjectURL(res.data)
  window.open(objectUrl, '_blank', 'noopener,noreferrer')
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}
