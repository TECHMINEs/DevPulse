import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import EmptyState from '../components/EmptyState';
import InvitePanel from '../components/InvitePanel';
import SkeletonBox from '../components/SkeletonBox';
import TeamMemberCard from '../components/TeamMemberCard';
import useStore from '../store/useStore';
import { getTeam, getLeaderboard, leaveTeam, deleteTeam } from '../api/teams';

const TeamDashboard = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = useStore((s) => s.user?.id);
  const [showInvite, setShowInvite] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const { data: teamData, isLoading, error, refetch } = useQuery({ queryKey: ['team', slug], queryFn: () => getTeam(slug), retry: false });
  const { data: leaderboardData } = useQuery({ queryKey: ['leaderboard', slug], queryFn: () => getLeaderboard(slug), enabled: !!teamData });

  // The header stays on screen while scrolling, but the panels it opens sit at the top of the page
  const openPanel = (show) => {
    show(true);
    window.scrollTo({ top: 0 });
  };

  const team = teamData?.team;
  const isOwner = team?.owner_id === userId;

  // An owner cannot leave, so they get delete where members get leave
  const exitMutation = useMutation({
    mutationFn: () => (isOwner ? deleteTeam(slug) : leaveTeam(slug)),
    onSuccess: () => {
      navigate('/teams', { replace: true });
      queryClient.removeQueries({ queryKey: ['team', slug] });
      queryClient.removeQueries({ queryKey: ['leaderboard', slug] });
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success(isOwner ? `${team.name} was deleted` : `You left ${team.name}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || (isOwner ? 'Failed to delete team' : 'Failed to leave team')),
  });

  const members = teamData?.members || [];
  const aggregateWellness = (teamData?.aggregate_wellness || []).map(d => ({
    date: d.score_date,
    score: parseFloat(d.avg_score),
  }));
  const leaderboard = leaderboardData?.leaderboard || [];
  const isAdmin = isOwner || members.some((m) => m.id === userId && m.role === 'admin');

  if (!team) {
    const noAccess = error?.response?.status === 403 || error?.response?.status === 404;
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 min-w-0 p-6">
          {isLoading && <SkeletonBox h="260px" />}
          {error && (
            <EmptyState
              icon={TriangleAlert}
              title={noAccess ? 'You cannot open this team' : 'Could not load the team'}
              description={noAccess
                ? 'It does not exist, or you are not a member. To join, ask the team admin for an invite link.'
                : 'Something went wrong while loading. Please try again.'}
              action={noAccess
                ? { label: 'Go to Teams', onClick: () => navigate('/teams') }
                : { label: 'Try Again', onClick: () => refetch() }}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <header className="sticky top-11 z-30 bg-surface-950/80 backdrop-blur-xl border-b border-line px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <Link to="/teams" className="text-xs text-surface-400 hover:text-white">All teams</Link>
              <h1 className="text-xl font-bold break-words">{team.name}</h1>
              <p className="text-xs text-surface-500 break-words">
                {team.description && `${team.description} · `}{members.length} {members.length === 1 ? 'member' : 'members'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {isAdmin && (
                <button type="button" onClick={() => (showInvite ? setShowInvite(false) : openPanel(setShowInvite))} aria-expanded={showInvite} className="btn-secondary text-sm">
                  {showInvite ? 'Close Invite' : 'Invite Member'}
                </button>
              )}
              <button type="button" onClick={() => openPanel(setConfirmExit)} className="btn-secondary text-sm">
                {isOwner ? 'Delete Team' : 'Leave Team'}
              </button>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-6 animate-fade-in">
          {confirmExit && (
            <div role="alertdialog" aria-labelledby="exit-heading" aria-describedby="exit-text" className="glass-card p-6">
              <h2 id="exit-heading" className="font-semibold text-white break-words">{isOwner ? 'Delete' : 'Leave'} {team.name}?</h2>
              <p id="exit-text" className="mt-1 text-sm text-surface-400">
                {isOwner
                  ? 'This removes the team for everyone and stops its invite links. Each person keeps their own scores. It cannot be undone.'
                  : 'The team will no longer see your scores. You will need a new invite link to come back.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => exitMutation.mutate()} disabled={exitMutation.isPending} className="btn-danger text-sm uppercase">
                  {isOwner
                    ? (exitMutation.isPending ? 'Deleting...' : 'Delete Team')
                    : (exitMutation.isPending ? 'Leaving...' : 'Leave Team')}
                </button>
                <button type="button" autoFocus onClick={() => setConfirmExit(false)} className="btn-secondary text-sm">{isOwner ? 'Keep Team' : 'Stay'}</button>
              </div>
            </div>
          )}

          {showInvite && <InvitePanel slug={slug} />}

          {/* Team wellness timeline */}
          <div className="glass-card p-6">
            <h2 className="text-sm font-semibold text-surface-300 mb-4">Team Wellness (30 days)</h2>
            {aggregateWellness.length === 0 ? (
              <p className="text-center text-surface-500 py-4">No scores yet. They appear after a member syncs their GitHub activity.</p>
            ) : <ResponsiveContainer width="100%" height={220}>
              <LineChart data={aggregateWellness}>
                <CartesianGrid strokeDasharray="3 3" stroke="#000000" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#a1a1aa' }} tickFormatter={d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                <Tooltip contentStyle={{ backgroundColor: '#000000', border: '1px solid #FF2626', borderRadius: 0, fontSize: '12px' }} />
                <Line type="monotone" dataKey="score" stroke="#FF2626" strokeWidth={2} dot={false} name="Team Avg" />
              </LineChart>
            </ResponsiveContainer>}
          </div>

          {/* Leaderboard */}
          <div className="glass-card p-6">
            <h2 className="text-sm font-semibold text-surface-300 mb-4">Leaderboard</h2>
            <div className="space-y-3">
              {leaderboard.map((member, i) => (
                <TeamMemberCard key={member.username} member={member} rank={i + 1} />
              ))}
            </div>
            {leaderboard.length === 0 && (
              <p className="text-center text-surface-500 py-4">No leaderboard data yet</p>
            )}
          </div>

          {/* At risk members */}
          {members.filter(m => m.risk_flag === 'high').length > 0 && (
            <div className="glass-card p-6 border-red-500/20">
              <h2 className="text-sm font-semibold text-red-400 mb-4">At Risk Members</h2>
              <div className="space-y-2">
                {members.filter(m => m.risk_flag === 'high').map(m => (
                  <div key={m.id} className="flex items-center gap-3 bg-red-500/5 rounded-lg p-3">
                    <img src={m.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.username}`} alt="" className="w-8 h-8 rounded-full" />
                    <span className="text-sm">{m.display_name || m.username}</span>
                    <span className="badge badge-danger ml-auto">Score: {parseFloat(m.latest_score).toFixed(0)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default TeamDashboard;
