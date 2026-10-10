// Counts only: never return addresses, user records, connection strings or evidence.
async function databaseReadiness(collection) {
  const count = (match) => [{ $match: match }, { $count: 'count' }];
  const numberTypes = ['double', 'int', 'long', 'decimal'];
  const invalidNumber = (field) => ({ $or: [
    { $not: [{ $in: [{ $type: `$${field}` }, numberTypes] }] },
    { $lt: [`$${field}`, 0] },
  ] });
  const [facets] = await collection.aggregate([{ $facet: {
    total: [{ $count: 'count' }],
    available: count({ status: 'available' }),
    taken: count({ status: 'taken' }),
    excludedStatus: count({ status: { $nin: ['available', 'taken'] } }),
    availableWithoutPropertyType: count({ status: 'available', propertyType: { $exists: false } }),
    availableWithoutLocation: count({ status: 'available', location: null }),
    availableUnresolved: count({ status: 'available', 'location.mapStatus': { $ne: 'resolved' } }),
    availableLegacyCoordinates: count({ status: 'available', coordinates: { $ne: null }, 'location.mapStatus': { $ne: 'resolved' } }),
    availableMalformed: count({ status: 'available', $expr: { $or: [
      { $ne: [{ $type: '$address' }, 'string'] },
      ...['pricePerMonth', 'bedrooms', 'bathrooms'].map(invalidNumber),
      { $not: [{ $in: [{ $type: '$propertyName' }, ['missing', 'null', 'string']] }] },
      { $not: [{ $in: [{ $type: '$photos' }, ['missing', 'null', 'array']] }] },
      { $ne: [{ $type: '$availableFrom' }, 'date'] },
      { $ne: [{ $type: '$availableUntil' }, 'date'] },
      { $gte: ['$availableFrom', '$availableUntil'] },
    ] } }),
  } }], { maxTimeMS: 15000 }).toArray();
  return Object.fromEntries(Object.entries(facets).map(([key, rows]) => [key, rows[0]?.count ?? 0]));
}
module.exports = { databaseReadiness };
