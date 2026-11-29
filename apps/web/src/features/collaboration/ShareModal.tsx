import {
  AlertCircle,
  Check,
  CloudOff,
  Copy,
  Globe,
  Link2,
  Loader2,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { apiClient, type ProjectShareInfoDto } from '@/services/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';

export function ShareModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const user = useAuthStore((s) => s.user);
  const schema = useSchemaStore((s) => s.schema);
  const activeProject = useWorkspaceStore((s) =>
    s.projects.find((p) => p.id === schema.id),
  );
  const ensureProjectOnCloud = useWorkspaceStore((s) => s.ensureProjectOnCloud);

  const [shareInfo, setShareInfo] = useState<ProjectShareInfoDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviting, setInviting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isOwner = shareInfo?.myRole === 'owner';

  const fetchShareInfo = useCallback(async () => {
    if (!user || !activeProject) {
      setShareInfo(null);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      if (activeProject.storageMode === 'local') {
        await ensureProjectOnCloud(schema.id);
      }
      try {
        const info = await apiClient.getShareInfo(schema.id);
        setShareInfo(info);
      } catch (firstErr: unknown) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (/not found|404/i.test(msg)) {
          await ensureProjectOnCloud(schema.id);
          const retried = await apiClient.getShareInfo(schema.id);
          setShareInfo(retried);
        } else {
          throw firstErr;
        }
      }
    } catch (err: unknown) {
      setShareInfo(null);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [activeProject, ensureProjectOnCloud, schema.id, user]);

  useEffect(() => {
    if (activeModal === 'share') {
      void fetchShareInfo();
    }
  }, [activeModal, fetchShareInfo]);

  const shareUrl =
    shareInfo?.isPublicLink && shareInfo.shareToken
      ? `${window.location.origin}/?share=${shareInfo.shareToken}`
      : '';

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !isOwner) return;
    setInviting(true);
    setErrorMsg(null);
    try {
      const { collaborators } = await apiClient.inviteCollaborator(schema.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setShareInfo((prev) => (prev ? { ...prev, collaborators } : prev));
      setInviteEmail('');
      pushToast(t('share.invitedToast', { email: inviteEmail.trim() }), 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setInviting(false);
    }
  };

  const handleChangeRole = async (userId: string, role: 'editor' | 'viewer') => {
    if (!isOwner) return;
    try {
      const { collaborators } = await apiClient.updateCollaboratorRole(schema.id, userId, role);
      setShareInfo((prev) => (prev ? { ...prev, collaborators } : prev));
      pushToast(t('share.roleUpdatedToast'), 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRemoveCollaborator = async (userId: string) => {
    try {
      const { collaborators } = await apiClient.removeCollaborator(schema.id, userId);
      setShareInfo((prev) => (prev ? { ...prev, collaborators } : prev));
      pushToast(t('share.removedToast'), 'info');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTogglePublicLink = async (enabled: boolean) => {
    if (!isOwner) return;
    try {
      const updated = await apiClient.updatePublicLink(schema.id, {
        isPublicLink: enabled,
      });
      setShareInfo((prev) =>
        prev
          ? {
              ...prev,
              isPublicLink: updated.isPublicLink,
              publicLinkRole: updated.publicLinkRole,
              shareToken: updated.shareToken,
            }
          : prev,
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handlePublicRoleChange = async (publicLinkRole: 'viewer' | 'editor') => {
    if (!isOwner) return;
    try {
      const updated = await apiClient.updatePublicLink(schema.id, { publicLinkRole });
      setShareInfo((prev) =>
        prev ? { ...prev, publicLinkRole: updated.publicLinkRole } : prev,
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushToast(t('toast.linkCopied'), 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('Clipboard unavailable.', 'warning');
    }
  };

  return (
    <Modal
      open={activeModal === 'share'}
      onClose={closeModal}
      title={t('share.title')}
      subtitle={t('share.subtitle')}
      maxWidthClass="max-w-lg"
    >
      <div className="p-5 space-y-4">
        {!user ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <CloudOff className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold text-[var(--tl-text)]">
                  {t('share.signInRequiredTitle')}
                </div>
                <p className="text-[var(--tl-text-muted)] leading-relaxed">
                  {t('share.signInRequiredDesc')}
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => openModal('auth')}
            >
              {t('header.signIn')}
            </Button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-[var(--tl-text-muted)] gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('share.loading')}</span>
          </div>
        ) : (
          <>
            {/* Invite by Email Form (Owner only) */}
            {isOwner && (
              <form className="flex gap-2" onSubmit={(e) => void handleInvite(e)}>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder={t('share.inviteEmail')}
                  className="flex-1 rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
                  className="rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2 text-xs"
                >
                  <option value="editor">{t('share.roles.editor')}</option>
                  <option value="viewer">{t('share.roles.viewer')}</option>
                </select>
                <Button type="submit" variant="primary" size="sm" disabled={inviting}>
                  {inviting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{t('share.inviteBtn')}</span>
                </Button>
              </form>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Members List: Owner + Collaborators */}
            <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] divide-y divide-[var(--tl-border)]">
              {shareInfo?.owner && (
                <div className="p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      displayName={shareInfo.owner.displayName}
                      avatarUrl={shareInfo.owner.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {shareInfo.owner.displayName}
                        {shareInfo.owner.userId === user.id && (
                          <span className="ml-1.5 text-[10px] text-[var(--tl-text-subtle)]">
                            ({t('share.you')})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--tl-text-subtle)] truncate">
                        {shareInfo.owner.email}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded bg-[var(--tl-accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--tl-accent-text)]">
                    <UserCheck className="h-3 w-3" />
                    {t('share.roles.owner')}
                  </span>
                </div>
              )}

              {shareInfo?.collaborators.map((member) => (
                <div
                  key={member.userId}
                  className="p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      displayName={member.displayName}
                      avatarUrl={member.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{member.displayName}</div>
                      <div className="text-[11px] text-[var(--tl-text-subtle)] truncate">
                        {member.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOwner ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            void handleChangeRole(
                              member.userId,
                              e.target.value as 'editor' | 'viewer',
                            )
                          }
                          className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 text-[11px]"
                        >
                          <option value="editor">{t('share.roles.editor')}</option>
                          <option value="viewer">{t('share.roles.viewer')}</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void handleRemoveCollaborator(member.userId)}
                          title={t('share.removeMember')}
                          className="text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <span className="rounded bg-[var(--tl-bg-active)] px-2 py-0.5 text-[10px] font-medium text-[var(--tl-text-muted)]">
                        {t(`share.roles.${member.role}`)}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {shareInfo && shareInfo.collaborators.length === 0 && (
                <div className="px-3 py-2.5 text-[11px] text-[var(--tl-text-subtle)]">
                  {t('share.noCollaboratorsYet')}
                </div>
              )}
            </div>

            {/* Public Share Link Section */}
            <div className="rounded-xl border border-[var(--tl-border)] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Globe className="h-4 w-4 text-[var(--tl-accent-text)] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-medium">{t('share.publicLink')}</div>
                    <div className="text-[11px] text-[var(--tl-text-muted)]">
                      {t('share.publicLinkDesc')}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={Boolean(shareInfo?.isPublicLink)}
                  disabled={!isOwner}
                  onChange={(checked) => void handleTogglePublicLink(checked)}
                />
              </div>

              {shareInfo?.isPublicLink && shareUrl && (
                <div className="space-y-2 border-t border-[var(--tl-border)] pt-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--tl-text-muted)] flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5" />
                      {t('share.linkAccessLabel')}
                    </span>
                    <select
                      disabled={!isOwner}
                      value={shareInfo.publicLinkRole}
                      onChange={(e) =>
                        void handlePublicRoleChange(e.target.value as 'viewer' | 'editor')
                      }
                      className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2 py-1 text-[11px]"
                    >
                      <option value="viewer">{t('share.linkRoles.viewer')}</option>
                      <option value="editor">{t('share.linkRoles.editor')}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      className="flex-1 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--tl-text-muted)] select-all"
                    />
                    <Button variant="primary" size="sm" onClick={handleCopyShareLink}>
                      {copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{t('share.copyLink')}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
