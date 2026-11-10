<?php
namespace App\Services;
use Illuminate\Support\Facades\{DB,Crypt,Mail};
class WorkspaceMail {
 public static function settings(): array {
  $raw=DB::table('workspace_mail_settings')->value('encrypted_data');
  return $raw ? json_decode(Crypt::decryptString($raw),true,512,JSON_THROW_ON_ERROR) : ['host'=>'smtp.gmail.com','port'=>587,'username'=>'','password'=>'','from'=>'','default_role'=>null,'notify'=>'','selected'=>0,'templates'=>[['name'=>'Default','subject'=>'Your Viola verification code','body'=>'Hello {{name}}, your code is {{code}}. Expires in 10 minutes. Never share it.']]];
 }
 public static function code(string $email,string $name,string $code): void {
  $s=self::settings(); $t=$s['templates'][$s['selected']];
  self::send($email,$t['subject'],str_replace(['{{name}}','{{code}}'],[$name,$code],$t['body']));
 }
 public static function send(string $email,string $subject,string $body): void {
  $s=self::settings();
  if(empty($s['password']) || empty($s['from'])) throw new \RuntimeException('SMTP is not configured.');
  Mail::build(['transport'=>'smtp','scheme'=>$s['port']==465?'smtps':'smtp','host'=>$s['host'],'port'=>$s['port'],'username'=>$s['username'],'password'=>$s['password'],'timeout'=>15,'require_tls'=>true])->raw($body,fn($m)=>$m->from($s['from'],'Viola Agency')->to($email)->subject($subject));
 }
}
