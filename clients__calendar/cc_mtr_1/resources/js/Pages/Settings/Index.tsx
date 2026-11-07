import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useMemo, useState } from 'react';
import { PageProps, Setting } from '@/types';

type CalendarTextField = {
    key: string;
    label: string;
    description: string;
    placeholder?: string;
};

type CalendarColorField = {
    key: string;
    label: string;
    description: string;
};

type CalendarColorGroup = {
    title: string;
    fields: CalendarColorField[];
};

type CalendarSettingsSchema = {
    defaults: Record<string, string>;
    textFields: CalendarTextField[];
    colorGroups: CalendarColorGroup[];
};

interface SettingsProps extends PageProps {
    settings: Record<string, Setting>;
    calendarSettingsSchema: CalendarSettingsSchema;
}

type SettingsFormData = {
    app_name: string;
    app_tagline: string;
    footer_text: string;
    primary_color: string;
    secondary_color: string;
} & Record<string, string>;

export default function SettingsIndex() {
    const { settings, appSettings, calendarSettingsSchema, auth } = usePage<SettingsProps>().props;
    const [logoPreview, setLogoPreview] = useState<string | null>(appSettings?.logo ?? null);

    const getSettingValue = (key: string, fallback: string) => settings?.[key]?.value || fallback;

    const calendarSettingValues = useMemo(
        () => Object.fromEntries(
            Object.entries(calendarSettingsSchema.defaults).map(([key, fallback]) => [key, getSettingValue(key, fallback)])
        ),
        [calendarSettingsSchema.defaults, settings],
    );

    const form = useForm<SettingsFormData>({
        app_name: getSettingValue('app_name', ''),
        app_tagline: getSettingValue('app_tagline', ''),
        footer_text: getSettingValue('footer_text', ''),
        primary_color: getSettingValue('primary_color', '#2563EB'),
        secondary_color: getSettingValue('secondary_color', '#1E40AF'),
        ...calendarSettingValues,
    });

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        router.put('/clients-calendar/settings', form.data, {
            preserveScroll: true,
        });
    };

    const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }

        const formData = new FormData();
        formData.append('logo', file);

        setLogoPreview(URL.createObjectURL(file));

        router.post('/clients-calendar/settings/logo', formData, {
            preserveScroll: true,
        });
    };

    return (
        <AuthenticatedLayout title="Settings">
            <Head title="Settings" />

            <div className="settings-page">
                {auth.isSuperAdmin && <section className="card telegram-dashboard-card"><div><h2 className="card-title">Telegram notifications</h2><p className="telegram-help">Configure Production Team alerts and manage recipients.</p></div><Link className="btn btn-secondary" href="/clients-calendar/settings/telegram">Open Telegram settings</Link></section>}
                <div className="card">
                    <h3 className="card-title settings-section-title">Branding</h3>

                    <div className="form-group settings-logo-group">
                        <label className="form-label">App Logo</label>
                        <div className="settings-logo-upload">
                            {logoPreview ? (
                                <img
                                    src={logoPreview}
                                    alt="Logo"
                                    className="settings-logo-preview"
                                />
                            ) : (
                                <div className="settings-logo-placeholder">V</div>
                            )}
                            <label className="btn btn-ghost settings-upload-button">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                                Upload New Logo
                                <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
                            </label>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label className="form-label">App Name</label>
                            <input className="form-input" value={form.data.app_name} onChange={event => form.setData('app_name', event.target.value)} placeholder="Viola Calendar" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Tagline</label>
                            <input className="form-input" value={form.data.app_tagline} onChange={event => form.setData('app_tagline', event.target.value)} placeholder="Marketing and Technology Agency" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Footer Text</label>
                            <textarea className="form-textarea" value={form.data.footer_text} onChange={event => form.setData('footer_text', event.target.value)} />
                        </div>

                        <div className="settings-brand-grid">
                            <ColorSettingField label="Primary Color" description="Primary brand color used across the app." value={form.data.primary_color} onChange={value => form.setData('primary_color', value)} />
                            <ColorSettingField label="Secondary Color" description="Secondary brand color used across the app." value={form.data.secondary_color} onChange={value => form.setData('secondary_color', value)} />
                        </div>

                        <div
                            className="settings-brand-preview"
                            style={{
                                background: `linear-gradient(135deg, ${form.data.primary_color}, ${form.data.secondary_color})`,
                            }}
                        >
                            <div className="settings-brand-preview-name">{form.data.app_name || 'Viola Calendar'}</div>
                            <div className="settings-brand-preview-tagline">{form.data.app_tagline || 'Marketing and Technology Agency'}</div>
                        </div>

                        <div className="settings-section-actions">
                            <button type="submit" className="btn btn-primary" disabled={form.processing}>
                                {form.processing ? 'Saving...' : 'Save Branding'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card">
                    <h3 className="card-title settings-section-title">Calendar Text</h3>

                    <form onSubmit={handleSubmit}>
                        <div className="settings-text-grid">
                            {calendarSettingsSchema.textFields.map(field => (
                                <TextSettingField
                                    key={field.key}
                                    label={field.label}
                                    description={field.description}
                                    value={form.data[field.key]}
                                    placeholder={field.placeholder}
                                    onChange={value => form.setData(field.key, value)}
                                />
                            ))}
                        </div>

                        <div className="settings-section-actions">
                            <button type="submit" className="btn btn-primary" disabled={form.processing}>
                                {form.processing ? 'Saving...' : 'Save Calendar Text'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card">
                    <h3 className="card-title settings-section-title">Calendar Colors</h3>

                    <form onSubmit={handleSubmit}>
                        <div className="settings-color-groups">
                            {calendarSettingsSchema.colorGroups.map(group => (
                                <div key={group.title} className="settings-color-group">
                                    <div className="settings-color-group-title">{group.title}</div>
                                    <div className="settings-color-grid">
                                        {group.fields.map(field => (
                                            <ColorSettingField
                                                key={field.key}
                                                label={field.label}
                                                description={field.description}
                                                value={form.data[field.key]}
                                                onChange={value => form.setData(field.key, value)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="settings-section-actions">
                            <button type="submit" className="btn btn-primary" disabled={form.processing}>
                                {form.processing ? 'Saving...' : 'Save Calendar Colors'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card settings-note-card">
                    <div className="settings-note-content">
                        <div className="settings-note-title">Client logo note</div>
                        <div className="settings-note-copy">
                            Each client now has four separate PNG uploads for Preparing Day, Posting Day, Production Day, and CGI Day. Upload the final artwork that should appear for each phase.
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

function ColorSettingField({
    label,
    description,
    value,
    onChange,
}: {
    label: string;
    description: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="form-group">
            <label className="form-label">{label}</label>
            <div className="settings-color-input-row">
                <input
                    type="color"
                    value={normalizeColorInputValue(value)}
                    onChange={event => onChange(event.target.value)}
                    className="settings-color-picker"
                />
                <input
                    className="form-input"
                    value={value}
                    onChange={event => onChange(event.target.value)}
                    style={{ fontFamily: 'monospace' }}
                />
            </div>
            <div className="settings-field-description">{description}</div>
        </div>
    );
}

function TextSettingField({
    label,
    description,
    value,
    placeholder,
    onChange,
}: {
    label: string;
    description: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="form-group">
            <label className="form-label">{label}</label>
            <input className="form-input" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} />
            <div className="settings-field-description">{description}</div>
        </div>
    );
}

function normalizeColorInputValue(value: string) {
    return /^#([0-9A-Fa-f]{6})$/.test(value) ? value : '#000000';
}
