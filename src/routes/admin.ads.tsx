import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getAdsOverview } from '@/lib/meta-ads.functions';
import { MetaAdsDashboard } from '@/components/admin/meta-ads-dashboard';

const adsQuery = (days: 7 | 30) => queryOptions({ queryKey: ['meta-ads', days], queryFn: () => getAdsOverview({ data: { days } }), staleTime: 60_000 });
export const Route = createFileRoute('/admin/ads')({
  validateSearch: (search: Record<string, unknown>): { days: 7 | 30 } => ({ days: Number(search['days']) === 30 ? 30 : 7 }),
  loaderDeps: ({ search }) => ({ days: search.days }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(adsQuery(deps.days)),
  head: () => ({ meta: [
    { title: 'Meta Ads campaigns — KnL Admin' },
    { name: 'description', content: 'Prepare KnL store campaigns, review ad budgets, monitor Meta advertising and manage account billing.' },
    { property: 'og:title', content: 'Meta Ads campaigns — KnL Admin' },
    { property: 'og:description', content: 'Manage KnL campaigns, ad spend, performance and Meta billing from the admin workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: AdsPage,
});
function AdsPage() {
  const { days } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(adsQuery(days));
  return <MetaAdsDashboard data={data} days={days} onDays={value => { void navigate({ search: { days: value } }); }} />;
}