import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/graphql/api";

export function useQueueJobQueueNames({
  enabled = true,
  refetchInterval,
}: {
  enabled?: boolean;
  refetchInterval?: number | false;
} = {}) {
  return useQuery({
    queryKey: ["queueJobQueueNames"],
    queryFn: ({ signal }) =>
      api.queueJobs(
        {
          input: {
            limit: 1,
            facets: { queue: { aggregate: true } },
          },
        },
        signal,
      ),
    select: (data) =>
      data.aggregations.queue?.map((queue) => queue.value) ?? [],
    enabled,
    refetchInterval,
  });
}
