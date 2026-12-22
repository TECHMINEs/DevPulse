import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TriangleAlert, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import EmptyState from '../components/EmptyState';
import SkeletonBox from '../components/SkeletonBox';
import { checkInvite, joinTeam } from '../api/teams';

const JoinTeam = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['invite', slug, token],
    queryFn: () => checkInvite(slug, token),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  const joinMutation = useMutation({
    mutationFn: () => joinTeam(slug, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success(`You joined ${data.team.name}`);
      navigate(`/teams/${slug}`, { replace: true });
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to join team');
      refetch(); // the invite may have been used or expired since the page opened
    },
  });

  // A 4xx answer means the link itself is the problem; anything else is worth another try
  const linkProblem = error?.response?.status < 500 ? error.response.data?.error : null;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 min-w-0 p-6">
        <div className="max-w-lg mx-auto mt-6 sm:mt-16">
          {isLoading && <SkeletonBox h="260px" />}

          {error && (linkProblem ? (
            <EmptyState
              icon={TriangleAlert}
              title="This invite does not work"
              description={linkProblem}
              action={{ label: 'Go to Teams', onClick: () => navigate('/teams') }}
            />
          ) : (
            <EmptyState
              icon={TriangleAlert}
              title="Could not check the invite"
              description="Something went wrong while loading. Please try again."
              action={{ label: 'Try Again', onClick: () => refetch() }}
            />
          ))}

          {data?.already_member && (
            <EmptyState
              icon={Users}
              title={`You are already in ${data.team.name}`}
              description="There is nothing more to do with this link."
              action={{ label: 'Open Team', onClick: () => navigate(`/teams/${slug}`) }}
            />
          )}

          {data && !data.already_member && (
            <div className="glass-card p-6 sm:p-8">
              <p className="text-sm text-surface-400">You have been invited to join</p>
              <h1 className="mt-1 text-2xl font-bold break-words">{data.team.name}</h1>
              {data.team.description && <p className="mt-2 text-surface-300 break-words">{data.team.description}</p>}
              <p className="mt-6 border-l-2 border-primary-500 pl-3 text-sm text-surface-300">
                Everyone in the team will be able to see your name, your wellness scores and whether you are at risk of burnout.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button type="button" onClick={() => joinMutation.mutate()} disabled={joinMutation.isPending} className="btn-primary text-sm">
                  {joinMutation.isPending ? 'Joining...' : 'Join Team'}
                </button>
                <button type="button" onClick={() => navigate('/teams')} className="btn-secondary text-sm">Not Now</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default JoinTeam;
