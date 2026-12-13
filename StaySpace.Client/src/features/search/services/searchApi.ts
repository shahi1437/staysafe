import apiClient from '../../../lib/apiClient';
import type {
  PagedResult,
  PropertySearchFilter,
  PropertySearchResult,
  Property,
} from '../../../types/property.types';

export const searchProperties = async (
  filter: PropertySearchFilter,
): Promise<PagedResult<PropertySearchResult>> => {
  try {
    const params: Record<string, unknown> = { ...filter };
    if (filter.amenities?.length) params.amenities = filter.amenities.join(',');
    if (filter.query && /[\u0980-\u09FF]/.test(filter.query)) {
      // Listings are mostly written in English, so also send the English name of a place typed in Bangla.
      const { matchBangladeshiLocation } = await import('../../../lib/nlu/bdGeoIndex');
      const place = matchBangladeshiLocation(filter.query);
      if (place && !place.isFuzzyCorrected) params.queryPlace = place.queryTerm;
    }
    const res = await apiClient.get('/client/search', { params });
    if (res.data?.data) {
      return res.data.data;
    }
    return {
      items: [],
      totalCount: 0,
      pageNumber: filter.pageNumber || 1,
      pageSize: filter.pageSize || 24,
      totalPages: 0,
    };
  } catch (error) {
    console.error('Error fetching live search results from API:', error);
    return {
      items: [],
      totalCount: 0,
      pageNumber: filter.pageNumber || 1,
      pageSize: filter.pageSize || 24,
      totalPages: 0,
      apiOffline: true,
    };
  }
};

export const getPropertyDetails = async (id: string): Promise<Property> => {
  const res = await apiClient.get(`/client/properties/${id}`);
  return res.data?.data ?? res.data;
};
