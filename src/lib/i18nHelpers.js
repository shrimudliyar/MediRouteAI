export function translateResource(resourceKey, t) {
  if (!resourceKey) return ''
  const facKey = `constants.facilities.${resourceKey}`
  const facVal = t(facKey)
  if (facVal !== facKey) return facVal

  const specKey = `constants.specialists.${resourceKey}`
  const specVal = t(specKey)
  if (specVal !== specKey) return specVal

  return resourceKey
}

export function translateArea(area, t) {
  if (!area) return ''
  const key = `constants.areas.${area}`
  const val = t(key)
  return val !== key ? val : area
}

export function translateEmergencyType(type, t) {
  if (!type) return ''
  const key = `constants.emergencyTypes.${type}`
  const val = t(key)
  return val !== key ? val : type
}

export function translateActivity(entry, t) {
  if (!entry) return { title: '', detail: '' }
  const mapParams = (params = {}) => {
    const out = { ...params }
    if (out.priority) out.priority = t(`status.priority.${out.priority}`, out.priority)
    if (out.type) out.type = translateEmergencyType(out.type, t)
    if (out.area) out.area = translateArea(out.area, t)
    if (out.resource) out.resource = translateResource(out.resource, t)
    return out
  }

  const title = entry.titleKey ? t(entry.titleKey, mapParams(entry.titleParams)) : entry.title
  const detail = entry.detailKey ? t(entry.detailKey, mapParams(entry.detailParams)) : entry.detail
  return { title, detail }
}
