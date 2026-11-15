<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{DB,Crypt};
use App\Services\WorkspaceMail;
class WorkspaceMailAdminController extends Controller {
 private function authorizeAdmin(Request $r): void { abort_unless($r->user()?->is_active && $r->user()->isSuperAdmin(),403); }
 public function show(Request $r) { $this->authorizeAdmin($r); $s=WorkspaceMail::settings(); $s['password_set']=!empty($s['password']); unset($s['password']); return response()->json(['settings'=>$s,'roles'=>\App\Models\Role::all(['id','name'])])->header('Cache-Control','no-store'); }
 public function save(Request $r) {
  $this->authorizeAdmin($r);
  $s=$r->validate(['host'=>'required|string|max:255','port'=>'required|integer|in:465,587','username'=>'required|string|max:255','password'=>'nullable|string|max:1024','from'=>'required|email','default_role'=>'nullable|integer|exists:roles,id','notify'=>'nullable|string|max:2000','selected'=>'required|integer|min:0','templates'=>'required|array|min:1|max:20','templates.*.name'=>'required|string|max:100','templates.*.subject'=>'required|string|max:200','templates.*.body'=>'required|string|max:10000']);
  foreach(array_filter(array_map('trim',explode(',',$s['notify'] ?? ''))) as $email) abort_unless(filter_var($email,FILTER_VALIDATE_EMAIL),422,'Invalid notification email.');
  abort_unless(isset($s['templates'][$s['selected']]),422);
  foreach($s['templates'] as $t) abort_unless(str_contains($t['body'],'{{code}}'),422,'Templates must contain {{code}}.');
  $s['default_role']=\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client','description'=>'Business owner'])->id;
  $s['password']=($s['password'] ?? '') ?: (WorkspaceMail::settings()['password'] ?? '');
  DB::table('workspace_mail_settings')->updateOrInsert(['id'=>1],['encrypted_data'=>Crypt::encryptString(json_encode($s,JSON_THROW_ON_ERROR))]);
  return response()->json(['ok'=>true]);
 }
 public function test(Request $r) {
  $this->authorizeAdmin($r); $d=$r->validate(['email'=>'required|email']);
  $key='smtp-test:'.$r->user()->id;
  if(\Illuminate\Support\Facades\RateLimiter::tooManyAttempts($key,6)) return response()->json(['message'=>'Six failed attempts. Try again in '.\Illuminate\Support\Facades\RateLimiter::availableIn($key).' seconds.'],429);
  try { WorkspaceMail::code($d['email'],'Test recipient','1234'); }
  catch(\Throwable $e) { report($e); \Illuminate\Support\Facades\RateLimiter::hit($key,300); return response()->json(['message'=>\Illuminate\Support\Facades\RateLimiter::tooManyAttempts($key,6)?'Six failed attempts. Try again in five minutes.':'Delivery failed. Check SMTP settings and server logs.'],422); }
  \Illuminate\Support\Facades\RateLimiter::clear($key);
  return response()->json(['ok'=>true]);
 }
}
