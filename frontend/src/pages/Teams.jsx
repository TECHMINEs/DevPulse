import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TriangleAlert, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import EmptyState from '../components/EmptyState';
import SkeletonBox from '../components/SkeletonBox';
import { createTeam, getTeams } from '../api/teams';

const Teams = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['teams'], queryFn: getTeams });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });

  const createMutation = useMutation({
    mutationFn: createTeam,
    onSuccess: ({ team }) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success('Team created');
      navigate(`/teams/${team.slug}`);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to create team'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate(form);
  };

  const teams = data?.teams || [];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <header className="sticky top-11 z-30 bg-surface-950/80 backdrop-blur-xl border-b border-line px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold">Teams</h1>
              <p className="text-xs text-surface-500">See how your team is doing together</p>
            </div>
            <button type="button" onClick={() => setShowForm(!showForm)} className="btn-primary text-sm whitespace-nowrap">
              {showForm ? 'Cancel' : 'New Team'}
            </button>
          </div>
        </header>

        <div className="p-6 space-y-6 animate-fade-in">
          {showForm && (
            <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4 max-w-xl">
              <h2 className="font-semibold text-white">Create a team</h2>
              <div>
                <label htmlFor="team-name" className="block text-sm text-surface-300 mb-1">Name</label>
                <input
                  id="team-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field w-full"
                  maxLength={100}
                  pattern=".*\S.*"
                  title="Enter a team name"
                  autoFocus
                  required
                />
              </div>
              <div>
                <label htmlFor="team-description" className="block text-sm text-surface-300 mb-1">Description (optional)</label>
                <input
                  id="team-description"
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field w-full"
                  maxLength={500}
                />
              </div>
              <button type="submit" className="btn-primary text-sm w-full sm:w-auto" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Team'}
              </button>
            </form>
          )}

          {isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SkeletonBox h="120px" /><SkeletonBox h="120px" />
            </div>
          )}

          {isError && (
            <EmptyState
              icon={TriangleAlert}
              title="Could not load your teams"
              description="Something went wrong while loading. Please try again."
              action={{ label: 'Try Again', onClick: () => refetch() }}
            />
          )}

          {data && teams.length === 0 && !showForm && (
            <EmptyState
              icon={Users}
              title="You are not in a team yet"
              description="Create a team and invite people to it, or open an invite link that a team admin has sent you."
              action={{ label: 'Create a Team', onClick: () => setShowForm(true) }}
            />
          )}

          {teams.length > 0 && (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {teams.map((team) => (
                <li key={team.id} className="min-w-0">
                  <Link to={`/teams/${team.slug}`} className="glass-card-hover block h-full p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-bold text-white break-words min-w-0">{team.name}</h2>
                      <span className="badge badge-info flex-shrink-0">{team.role}</span>
                    </div>
                    {team.description && <p className="mt-1 text-sm text-surface-400 break-words">{team.description}</p>}
                    <p className="mt-3 text-xs text-surface-500">
                      {team.member_count} {team.member_count === 1 ? 'member' : 'members'}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
};

export default Teams;
