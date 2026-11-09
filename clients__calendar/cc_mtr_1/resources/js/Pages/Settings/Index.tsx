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
        <AuthenticatedLayout title="Settings" data-ui-title="copy-8ff4c965f783">
            <Head title="Settings" data-ui-title="copy-8ff4c965f783" />

            <div className="settings-page">
                {auth.isSuperAdmin && <section className="card telegram-dashboard-card"><div><h2 className="card-title" data-ui-copy="copy-78f1bdd1e847">Telegram notifications</h2><p className="telegram-help" data-ui-copy="copy-f6ba6a3c35ef">Configure Production Team alerts and manage recipients.</p></div><Link className="btn btn-secondary" href="/clients-calendar/settings/telegram">Open Telegram settings</Link></section>}
                <section className="card"><h3 className="card-title" data-ui-copy="copy-ca92eea676c1">Workspace branding & theme</h3><p data-ui-copy="copy-f8324a1f58d7">Logo, workspace name, tagline, footer and shared colors are managed in the main workspace Profile → Workspace branding & theme by a super administrator.</p></section>

                <div className="card">
                    <h3 className="card-title settings-section-title" data-ui-copy="copy-126f62c65b08">Calendar Text</h3>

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
                                {form.processing ? <span data-ui-copy="copy-280effc96ae5">{"Saving..."}</span> : <span data-ui-copy="copy-b355d3040b77">{"Save Calendar Text"}</span>}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card">
                    <h3 className="card-title settings-section-title" data-ui-copy="copy-1f3a455d0ae4">Calendar Colors</h3>
                    <label className="form-label" htmlFor="weekday-opacity"><span data-ui-copy="copy-3e7f930a50cd">Weekday background opacity: </span>{form.data.calendar_weekday_opacity || '100'}%</label>
                    <input id="weekday-opacity" type="range" min="0" max="100" value={form.data.calendar_weekday_opacity || '100'} onChange={event => form.setData('calendar_weekday_opacity', event.target.value)} />
                    <p data-ui-copy="copy-99c19fd694dd">Weekday background and text colors are independent below. Save Calendar Colors to apply.</p>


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
                                {form.processing ? <span data-ui-copy="copy-280effc96ae5">{"Saving..."}</span> : <span data-ui-copy="copy-e94f0d24939b">{"Save Calendar Colors"}</span>}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card settings-note-card">
                    <div className="settings-note-content">
                        <div className="settings-note-title" data-ui-copy="copy-9a055105ffc4">Client logo note</div>
                        <div className="settings-note-copy" data-ui-copy="copy-554748f34cd2">
                            Each client now has three separate PNG uploads for Preparing Day, Post date, and Production Day. Upload the final artwork that should appear for each phase.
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
                    style={{ fontFamily: 'ViolaEng, sans-serif' }}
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
