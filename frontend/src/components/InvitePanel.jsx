import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { generateInvite } from '../api/teams';

const InvitePanel = ({ slug }) => {
  const linkRef = useRef(null);
  const inviteMutation = useMutation({
    mutationFn: () => generateInvite(slug),
    onError: (err) => toast.error(err.response?.data?.error || 'Failed to create the invite link'),
  });
  const invite = inviteMutation.data;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      toast.success('Invite link copied');
    } catch {
      // The clipboard is blocked on plain http and by some browser settings
      linkRef.current.select();
      toast.error('Could not copy. The link is selected, so copy it from there.');
    }
  };

  return (
    <section className="glass-card p-6" aria-labelledby="invite-heading">
      <h2 id="invite-heading" className="text-sm font-semibold text-surface-300">Invite someone</h2>
      <p className="mt-1 text-sm text-surface-400">
        Each link lets one person join and works for 7 days. Create a new link for every person.
      </p>

      {invite && (
        <div className="mt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              ref={linkRef}
              type="text"
              readOnly
              value={invite.inviteUrl}
              onFocus={(e) => e.target.select()}
              aria-label="Invite link"
              className="input-field flex-1 min-w-0 font-mono text-xs"
            />
            <button type="button" onClick={copyLink} className="btn-primary text-sm">Copy Link</button>
          </div>
          <p className="mt-2 text-xs text-surface-400">
            Expires {new Date(invite.expires_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => inviteMutation.mutate()}
        disabled={inviteMutation.isPending}
        className="btn-secondary mt-4 text-sm"
      >
        {inviteMutation.isPending ? 'Creating...' : invite ? 'Create Another Link' : 'Create Invite Link'}
      </button>
    </section>
  );
};

export default InvitePanel;
