<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;

class ProfileUpdateRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'username' => ['nullable', 'string', 'min:4', 'max:40', 'regex:/^[a-zA-Z0-9_.-]+$/', function ($attribute, $value, $fail) {
                if ($value !== null && DB::table('users')->whereRaw('LOWER(username) = ?', [strtolower($value)])->where('id', '!=', $this->user()->id)->exists()) {
                    $fail('That username is already in use. Choose another.');
                }
            }],
            'job_title' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($this->user()->id),
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower(trim($this->input('email')))]);
        }
        if (is_string($this->input('username'))) {
            $this->merge(['username' => strtolower(ltrim(trim($this->input('username')), '@'))]);
        }
    }
}
