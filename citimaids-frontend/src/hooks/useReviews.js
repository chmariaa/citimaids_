import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

/**
 * useReviews — fetches publicly-approved reviews from the API.
 * Syncs automatically across tabs and windows whenever reviews are updated or submitted.
 */
export function useReviews() {
  const [reviews, setReviews] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReviews = useCallback(() => {
    setLoading(true);
    api
      .get('/reviews')
      .then(({ data }) => {
        setReviews(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch((err) => {
        console.warn('useReviews fetch error:', err);
        setError(err);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchReviews();

    const handleUpdate = () => {
      fetchReviews();
    };

    const handleStorage = (e) => {
      if (e.key === 'citimaids_reviews_updated_at') {
        fetchReviews();
      }
    };

    window.addEventListener('citimaids-reviews-updated', handleUpdate);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleUpdate);

    return () => {
      window.removeEventListener('citimaids-reviews-updated', handleUpdate);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleUpdate);
    };
  }, [fetchReviews]);

  /**
   * submitReview — posts a new review (auto-published as approved) and returns the response.
   * Broadcasts review update event so public testimonials and admin panel update instantly.
   */
  const submitReview = useCallback(async (payload) => {
    const { data } = await api.post('/reviews', payload);
    window.dispatchEvent(new CustomEvent('citimaids-reviews-updated'));
    try {
      localStorage.setItem('citimaids_reviews_updated_at', String(Date.now()));
    } catch {
      /* ignore storage access errors */
    }
    return data;
  }, []);

  return { reviews, loading, error, refetch: fetchReviews, submitReview };
}
