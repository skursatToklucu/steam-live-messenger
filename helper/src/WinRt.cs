// Await WinRT async operations without the framework's extension methods.
// The in-box compiler sees System32\WinMetadata\*.winmd (split metadata),
// which does not unify with System.Runtime.WindowsRuntime's GetAwaiter/AsTask
// overloads, so we bridge IAsyncOperation<T> to Task<T> ourselves through the
// operation's own Completed callback. MIT License.
using System;
using System.Threading.Tasks;
using Windows.Foundation;

namespace SteamLiveMessenger.MediaHelper
{
    internal static class WinRt
    {
        public static Task<T> AsTask<T>(IAsyncOperation<T> op)
        {
            var tcs = new TaskCompletionSource<T>();
            op.Completed = (o, status) =>
            {
                try
                {
                    if (status == AsyncStatus.Completed) tcs.TrySetResult(o.GetResults());
                    else if (status == AsyncStatus.Canceled) tcs.TrySetCanceled();
                    else tcs.TrySetException(o.ErrorCode ?? new Exception("WinRT operation failed"));
                }
                catch (Exception ex) { tcs.TrySetException(ex); }
            };
            return tcs.Task;
        }

        public static Task<TResult> AsTask<TResult, TProgress>(IAsyncOperationWithProgress<TResult, TProgress> op)
        {
            var tcs = new TaskCompletionSource<TResult>();
            op.Completed = (o, status) =>
            {
                try
                {
                    if (status == AsyncStatus.Completed) tcs.TrySetResult(o.GetResults());
                    else if (status == AsyncStatus.Canceled) tcs.TrySetCanceled();
                    else tcs.TrySetException(o.ErrorCode ?? new Exception("WinRT operation failed"));
                }
                catch (Exception ex) { tcs.TrySetException(ex); }
            };
            return tcs.Task;
        }
    }
}
